import "server-only";

import {
  APIConnectionTimeoutError,
  AuthenticationError,
  PermissionDeniedError,
  RateLimitError,
  type OpenAI,
} from "openai";
import { createOpenAIClient } from "@/lib/openai/openai-client";
import { PREMARKET_AI_MAX_OUTPUT_TOKENS } from "@/lib/premarket-ai/constants";
import { getPremarketAiTickerEvidence } from "@/lib/premarket-ai/context";
import { hasForbiddenPremarketTradingDirective } from "@/lib/premarket-ai/directive-guard";
import { PremarketAiError } from "@/lib/premarket-ai/errors";
import { groundPremarketAiDraft, isPremarketAiDraftGrounded } from "@/lib/premarket-ai/grounding";
import { validatePremarketAiLanguage } from "@/lib/premarket-ai/language-validator";
import {
  buildPremarketAiInput,
  buildPremarketAiInstructions,
  buildPremarketAiRepairInput,
  buildPremarketAiRepairInstructions,
} from "@/lib/premarket-ai/prompt";
import { PREMARKET_AI_DRAFT_JSON_SCHEMA } from "@/lib/premarket-ai/schema";
import { validatePremarketAiDraft } from "@/lib/premarket-ai/validator";
import type { PremarketAiContext, PremarketAiDraft } from "@/types/premarket-ai";

type TokenUsage = { inputTokens: number; outputTokens: number };
export type GeneratedPremarketAiDraft = TokenUsage & { draft: PremarketAiDraft };

function usage(response: OpenAI.Responses.Response): TokenUsage {
  return {
    inputTokens: Math.max(0, Math.trunc(response.usage?.input_tokens ?? 0)),
    outputTokens: Math.max(0, Math.trunc(response.usage?.output_tokens ?? 0)),
  };
}

function hasRefusal(output: OpenAI.Responses.ResponseOutputItem[]): boolean {
  return output.some(
    (item) => item.type === "message" && item.content.some((content) => content.type === "refusal"),
  );
}

function mapOpenAIError(error: unknown): PremarketAiError {
  if (error instanceof PremarketAiError) return error;
  if (error instanceof APIConnectionTimeoutError) return new PremarketAiError("PREMARKET_AI_TIMEOUT");
  if (error instanceof RateLimitError) return new PremarketAiError("PREMARKET_AI_RATE_LIMITED");
  if (error instanceof AuthenticationError || error instanceof PermissionDeniedError) return new PremarketAiError("PREMARKET_AI_FAILED");
  return new PremarketAiError("PREMARKET_AI_FAILED");
}

async function requestStructuredDraft(input: {
  client: OpenAI;
  model: string;
  instructions: string;
  promptInput: string;
}): Promise<GeneratedPremarketAiDraft> {
  try {
    const response = await input.client.responses.create({
      model: input.model,
      instructions: input.instructions,
      input: input.promptInput,
      max_output_tokens: PREMARKET_AI_MAX_OUTPUT_TOKENS,
      store: false,
      text: {
        format: {
          type: "json_schema",
          name: "premarket_research_draft",
          description: "A conditional premarket research draft, not investment advice or trade execution.",
          strict: true,
          schema: PREMARKET_AI_DRAFT_JSON_SCHEMA,
        },
      },
    });
    const tokenUsage = usage(response);
    if (response.status !== "completed" || hasRefusal(response.output) || !response.output_text.trim()) {
      throw new PremarketAiError("PREMARKET_AI_INVALID_OUTPUT", tokenUsage.inputTokens, tokenUsage.outputTokens);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(response.output_text);
    } catch {
      throw new PremarketAiError("PREMARKET_AI_INVALID_OUTPUT", tokenUsage.inputTokens, tokenUsage.outputTokens);
    }
    const validated = validatePremarketAiDraft(parsed);
    if (!validated.ok) {
      throw new PremarketAiError("PREMARKET_AI_INVALID_OUTPUT", tokenUsage.inputTokens, tokenUsage.outputTokens);
    }
    return { draft: validated.value, ...tokenUsage };
  } catch (error) {
    throw mapOpenAIError(error);
  }
}

function addPriorUsage(error: unknown, prior: TokenUsage): PremarketAiError {
  const normalized = mapOpenAIError(error);
  return new PremarketAiError(
    normalized.code,
    prior.inputTokens + normalized.inputTokens,
    prior.outputTokens + normalized.outputTokens,
  );
}

function hasSemanticViolation(
  draft: PremarketAiDraft,
  context: PremarketAiContext,
): boolean {
  const evidenceTickers = getPremarketAiTickerEvidence(context);
  return (
    !validatePremarketAiLanguage(draft, context.locale) ||
    hasForbiddenPremarketTradingDirective(draft) ||
    !isPremarketAiDraftGrounded(draft, context.watchlist.map((item) => item.ticker), evidenceTickers)
  );
}

export async function generatePremarketAiDraft(input: {
  context: PremarketAiContext;
  model: string;
}): Promise<GeneratedPremarketAiDraft> {
  if (!process.env.OPENAI_API_KEY?.trim()) {
    throw new PremarketAiError("OPENAI_NOT_CONFIGURED");
  }
  const client = createOpenAIClient();
  const activeTickers = input.context.watchlist.map((item) => item.ticker);
  const evidenceTickers = getPremarketAiTickerEvidence(input.context);
  const first = await requestStructuredDraft({
    client,
    model: input.model,
    instructions: buildPremarketAiInstructions(input.context.locale),
    promptInput: buildPremarketAiInput(input.context),
  });
  const firstGrounded = groundPremarketAiDraft(first.draft, activeTickers, evidenceTickers);
  const totalUsage: TokenUsage = {
    inputTokens: first.inputTokens,
    outputTokens: first.outputTokens,
  };
  if (!hasSemanticViolation(firstGrounded, input.context)) {
    return { draft: firstGrounded, ...totalUsage };
  }

  let repaired: GeneratedPremarketAiDraft;
  try {
    repaired = await requestStructuredDraft({
      client,
      model: input.model,
      instructions: buildPremarketAiRepairInstructions(input.context.locale),
      promptInput: buildPremarketAiRepairInput({ context: input.context, firstResult: firstGrounded }),
    });
  } catch (error) {
    throw addPriorUsage(error, totalUsage);
  }
  totalUsage.inputTokens += repaired.inputTokens;
  totalUsage.outputTokens += repaired.outputTokens;
  const repairedGrounded = groundPremarketAiDraft(repaired.draft, activeTickers, evidenceTickers);
  if (hasSemanticViolation(repairedGrounded, input.context)) {
    throw new PremarketAiError("PREMARKET_AI_INVALID_OUTPUT", totalUsage.inputTokens, totalUsage.outputTokens);
  }
  return { draft: repairedGrounded, ...totalUsage };
}

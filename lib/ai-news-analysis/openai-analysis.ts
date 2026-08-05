import "server-only";

import {
  APIConnectionTimeoutError,
  AuthenticationError,
  PermissionDeniedError,
  RateLimitError,
  type OpenAI,
} from "openai";
import {
  NEWS_ANALYSIS_MAX_OUTPUT_TOKENS,
} from "@/lib/ai-news-analysis/constants";
import { AiNewsAnalysisError } from "@/lib/ai-news-analysis/errors";
import {
  groundAffectedTickers,
  hasCandidateTickerLeakage,
  type TickerCompanyName,
} from "@/lib/ai-news-analysis/grounding";
import { validateAnalysisLanguage } from "@/lib/ai-news-analysis/language-validator";
import {
  buildNewsAnalysisInput,
  buildNewsAnalysisInstructions,
  buildNewsAnalysisRepairInput,
  buildNewsAnalysisRepairInstructions,
  type AiNewsPromptInput,
} from "@/lib/ai-news-analysis/prompt";
import { AI_NEWS_ANALYSIS_JSON_SCHEMA } from "@/lib/ai-news-analysis/schema";
import { validateAiNewsAnalysisOutput } from "@/lib/ai-news-analysis/validator";
import { createOpenAIClient } from "@/lib/openai/openai-client";
import type {
  AiNewsAnalysisLocale,
  AiNewsAnalysisOutput,
} from "@/types/ai-news-analysis";

type TokenUsage = { inputTokens: number; outputTokens: number };

export type GeneratedAiNewsAnalysis = TokenUsage & {
  output: AiNewsAnalysisOutput;
};

function responseHasRefusal(output: OpenAI.Responses.ResponseOutputItem[]): boolean {
  return output.some(
    (item) =>
      item.type === "message" && item.content.some((content) => content.type === "refusal"),
  );
}

function tokenUsage(response: OpenAI.Responses.Response): TokenUsage {
  return {
    inputTokens: Math.max(0, Math.trunc(response.usage?.input_tokens ?? 0)),
    outputTokens: Math.max(0, Math.trunc(response.usage?.output_tokens ?? 0)),
  };
}

function mapOpenAIError(error: unknown): AiNewsAnalysisError {
  if (error instanceof AiNewsAnalysisError) return error;
  if (error instanceof APIConnectionTimeoutError) {
    return new AiNewsAnalysisError("AI_ANALYSIS_TIMEOUT");
  }
  if (error instanceof RateLimitError) {
    return new AiNewsAnalysisError("AI_ANALYSIS_RATE_LIMITED");
  }
  if (error instanceof AuthenticationError || error instanceof PermissionDeniedError) {
    return new AiNewsAnalysisError("AI_ANALYSIS_FAILED");
  }
  return new AiNewsAnalysisError("AI_ANALYSIS_FAILED");
}

async function requestStructuredAnalysis(input: {
  client: OpenAI;
  model: string;
  instructions: string;
  promptInput: string;
}): Promise<GeneratedAiNewsAnalysis> {
  try {
    const response = await input.client.responses.create({
      model: input.model,
      instructions: input.instructions,
      input: input.promptInput,
      max_output_tokens: NEWS_ANALYSIS_MAX_OUTPUT_TOKENS,
      store: false,
      text: {
        format: {
          type: "json_schema",
          name: "company_news_analysis",
          description: "A structured, evidence-limited analysis of one company-news record.",
          strict: true,
          schema: AI_NEWS_ANALYSIS_JSON_SCHEMA,
        },
      },
    });
    const usage = tokenUsage(response);

    if (response.status !== "completed" || responseHasRefusal(response.output)) {
      throw new AiNewsAnalysisError(
        "AI_ANALYSIS_FAILED",
        usage.inputTokens,
        usage.outputTokens,
      );
    }

    const outputText = response.output_text.trim();
    if (!outputText) {
      throw new AiNewsAnalysisError(
        "AI_ANALYSIS_FAILED",
        usage.inputTokens,
        usage.outputTokens,
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(outputText);
    } catch {
      throw new AiNewsAnalysisError(
        "AI_ANALYSIS_FAILED",
        usage.inputTokens,
        usage.outputTokens,
      );
    }

    const validated = validateAiNewsAnalysisOutput(parsed);
    if (!validated.ok) {
      throw new AiNewsAnalysisError(
        "AI_ANALYSIS_FAILED",
        usage.inputTokens,
        usage.outputTokens,
      );
    }

    return {
      output: validated.value,
      ...usage,
    };
  } catch (error) {
    throw mapOpenAIError(error);
  }
}

function addPriorUsage(error: unknown, priorUsage: TokenUsage): AiNewsAnalysisError {
  const normalized = mapOpenAIError(error);
  return new AiNewsAnalysisError(
    normalized.code,
    priorUsage.inputTokens + normalized.inputTokens,
    priorUsage.outputTokens + normalized.outputTokens,
  );
}

export async function generateAiNewsAnalysis(input: {
  news: AiNewsPromptInput;
  tickerCompanyNames: TickerCompanyName[];
  locale: AiNewsAnalysisLocale;
  model: string;
}): Promise<GeneratedAiNewsAnalysis> {
  try {
    const client = createOpenAIClient();
    const groundedTickers = groundAffectedTickers({
      title: input.news.title,
      summary: input.news.summary,
      candidateTickers: input.news.tickers,
      tickerCompanyNames: input.tickerCompanyNames,
    });
    const first = await requestStructuredAnalysis({
      client,
      model: input.model,
      instructions: buildNewsAnalysisInstructions(input.locale),
      promptInput: buildNewsAnalysisInput(input.news),
    });
    const firstHasLanguageViolation = !validateAnalysisLanguage(first.output, input.locale);
    const firstHasTickerLeakage = hasCandidateTickerLeakage({
      output: first.output,
      candidateTickers: input.news.tickers,
      groundedTickers,
      tickerCompanyNames: input.tickerCompanyNames,
    });

    let finalOutput = first.output;
    let totalUsage: TokenUsage = {
      inputTokens: first.inputTokens,
      outputTokens: first.outputTokens,
    };

    if (firstHasLanguageViolation || firstHasTickerLeakage) {
      let repaired: GeneratedAiNewsAnalysis;
      try {
        repaired = await requestStructuredAnalysis({
          client,
          model: input.model,
          instructions: buildNewsAnalysisRepairInstructions(input.locale),
          promptInput: buildNewsAnalysisRepairInput({
            news: input.news,
            firstResult: first.output,
            locale: input.locale,
          }),
        });
      } catch (error) {
        throw addPriorUsage(error, totalUsage);
      }

      totalUsage = {
        inputTokens: totalUsage.inputTokens + repaired.inputTokens,
        outputTokens: totalUsage.outputTokens + repaired.outputTokens,
      };
      const repairedHasLanguageViolation = !validateAnalysisLanguage(
        repaired.output,
        input.locale,
      );
      const repairedHasTickerLeakage = hasCandidateTickerLeakage({
        output: repaired.output,
        candidateTickers: input.news.tickers,
        groundedTickers,
        tickerCompanyNames: input.tickerCompanyNames,
      });
      if (repairedHasLanguageViolation || repairedHasTickerLeakage) {
        throw new AiNewsAnalysisError(
          "AI_ANALYSIS_FAILED",
          totalUsage.inputTokens,
          totalUsage.outputTokens,
        );
      }
      finalOutput = repaired.output;
    }

    return {
      output: {
        ...finalOutput,
        // The model's affected_tickers are never trusted or persisted.
        affected_tickers: groundedTickers,
      },
      ...totalUsage,
    };
  } catch (error) {
    throw mapOpenAIError(error);
  }
}

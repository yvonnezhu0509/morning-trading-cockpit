import { isAppErrorCode, type AppErrorCode } from "@/lib/app-errors";
import { validatePremarketAiDraft } from "@/lib/premarket-ai/validator";
import type {
  PremarketAiDraftMetadata,
  PremarketAiDraftResponse,
  PremarketAiLocale,
} from "@/types/premarket-ai";

export class PremarketAiClientError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "PremarketAiClientError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

const expectedErrorCodes = new Set<AppErrorCode>([
  "UNAUTHORIZED",
  "NETWORK_ERROR",
  "OPENAI_NOT_CONFIGURED",
  "INVALID_PREMARKET_AI_REQUEST",
  "PREMARKET_AI_CONTEXT_FAILED",
  "PREMARKET_AI_TIMEOUT",
  "PREMARKET_AI_RATE_LIMITED",
  "PREMARKET_AI_INVALID_OUTPUT",
  "PREMARKET_AI_INSUFFICIENT_CONTEXT",
  "PREMARKET_AI_FAILED",
]);

function responseErrorCode(value: unknown): AppErrorCode {
  if (!isRecord(value)) return "PREMARKET_AI_FAILED";
  return isAppErrorCode(value.code) && expectedErrorCodes.has(value.code) ? value.code : "PREMARKET_AI_FAILED";
}

function mapMetadata(value: unknown, planDate: string, locale: PremarketAiLocale): PremarketAiDraftMetadata | null {
  if (!isRecord(value)) return null;
  const integerKeys = [
    "inputTokens",
    "outputTokens",
    "newsItemsUsed",
    "researchItemsUsed",
    "watchlistItemsConsidered",
    "marketContextAssetsAvailable",
    "marketContextAssetsUnavailable",
  ] as const;
  if (
    value.planDate !== planDate ||
    value.locale !== locale ||
    typeof value.model !== "string" || !value.model.trim() ||
    typeof value.promptVersion !== "string" || !value.promptVersion.trim() ||
    typeof value.inputHash !== "string" || !value.inputHash.trim() ||
    integerKeys.some((key) => !Number.isInteger(value[key]) || (value[key] as number) < 0)
  ) return null;

  return {
    planDate,
    locale,
    model: value.model,
    promptVersion: value.promptVersion,
    inputHash: value.inputHash,
    inputTokens: value.inputTokens as number,
    outputTokens: value.outputTokens as number,
    newsItemsUsed: value.newsItemsUsed as number,
    researchItemsUsed: value.researchItemsUsed as number,
    watchlistItemsConsidered: value.watchlistItemsConsidered as number,
    marketContextAssetsAvailable: value.marketContextAssetsAvailable as number,
    marketContextAssetsUnavailable: value.marketContextAssetsUnavailable as number,
  };
}

function mapSuccessResponse(
  value: unknown,
  planDate: string,
  locale: PremarketAiLocale,
): PremarketAiDraftResponse | null {
  if (!isRecord(value) || value.ok !== true) return null;
  const draft = validatePremarketAiDraft(value.draft);
  const metadata = mapMetadata(value.metadata, planDate, locale);
  return draft.ok && metadata ? { ok: true, draft: draft.value, metadata } : null;
}

export async function requestPremarketAiDraft(input: {
  planDate: string;
  locale: PremarketAiLocale;
  force: boolean;
  signal: AbortSignal;
}): Promise<PremarketAiDraftResponse> {
  try {
    const response = await fetch("/api/ai/premarket/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      signal: input.signal,
      body: JSON.stringify({
        planDate: input.planDate,
        locale: input.locale,
        force: input.force,
      }),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new PremarketAiClientError(responseErrorCode(payload));
    const mapped = mapSuccessResponse(payload, input.planDate, input.locale);
    if (!mapped) throw new PremarketAiClientError("PREMARKET_AI_INVALID_OUTPUT");
    return mapped;
  } catch (error) {
    if (error instanceof PremarketAiClientError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new PremarketAiClientError("NETWORK_ERROR");
  }
}

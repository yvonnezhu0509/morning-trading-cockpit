import type { TranslationKey } from "@/i18n/get-dictionary";

export const ERROR_TRANSLATION_KEYS = {
  UNAUTHORIZED: "error.UNAUTHORIZED",
  AUTH_REQUIRED: "error.AUTH_REQUIRED",
  DUPLICATE_TICKER: "error.DUPLICATE_TICKER",
  NETWORK_ERROR: "error.NETWORK_ERROR",
  DATABASE_ERROR: "error.DATABASE_ERROR",
  LOAD_FAILED: "error.LOAD_FAILED",
  CREATE_FAILED: "error.CREATE_FAILED",
  UPDATE_FAILED: "error.UPDATE_FAILED",
  DELETE_FAILED: "error.DELETE_FAILED",
  MIGRATION_FAILED: "error.MIGRATION_FAILED",
  INVALID_RESEARCH_TYPE: "error.INVALID_RESEARCH_TYPE",
  INVALID_TICKER: "error.INVALID_TICKER",
  INVALID_WATCHLIST_INPUT: "error.INVALID_WATCHLIST_INPUT",
  INVALID_SORT_ORDER: "error.INVALID_SORT_ORDER",
  INVALID_PLAN_DATE: "error.INVALID_PLAN_DATE",
  INVALID_PLAYBOOK_LINK: "error.INVALID_PLAYBOOK_LINK",
  PLAYBOOK_IN_USE: "error.PLAYBOOK_IN_USE",
  PLAN_NOT_FOUND: "error.PLAN_NOT_FOUND",
  PLAN_FROZEN: "error.PLAN_FROZEN",
  NEWS_PROVIDER_NOT_CONFIGURED: "error.NEWS_PROVIDER_NOT_CONFIGURED",
  WATCHLIST_EMPTY: "error.WATCHLIST_EMPTY",
  NEWS_PROVIDER_RATE_LIMITED: "error.NEWS_PROVIDER_RATE_LIMITED",
  NEWS_PROVIDER_UNAVAILABLE: "error.NEWS_PROVIDER_UNAVAILABLE",
  NEWS_SCAN_FAILED: "error.NEWS_SCAN_FAILED",
  NEWS_LOAD_FAILED: "error.NEWS_LOAD_FAILED",
  NEWS_PAGINATION_FAILED: "error.NEWS_PAGINATION_FAILED",
  MARKET_CONTEXT_NOT_CONFIGURED: "error.MARKET_CONTEXT_NOT_CONFIGURED",
  MARKET_CONTEXT_PROVIDER_FAILED: "error.MARKET_CONTEXT_PROVIDER_FAILED",
  MARKET_CONTEXT_FAILED: "error.MARKET_CONTEXT_FAILED",
  INVALID_AI_ANALYSIS_REQUEST: "error.INVALID_AI_ANALYSIS_REQUEST",
  INVALID_AI_BATCH_REQUEST: "error.INVALID_AI_BATCH_REQUEST",
  AI_BATCH_TOO_LARGE: "error.AI_BATCH_TOO_LARGE",
  NEWS_ITEM_NOT_FOUND: "error.NEWS_ITEM_NOT_FOUND",
  OPENAI_NOT_CONFIGURED: "error.OPENAI_NOT_CONFIGURED",
  AI_ANALYSIS_TIMEOUT: "error.AI_ANALYSIS_TIMEOUT",
  AI_ANALYSIS_RATE_LIMITED: "error.AI_ANALYSIS_RATE_LIMITED",
  AI_ANALYSIS_FAILED: "error.AI_ANALYSIS_FAILED",
  AI_ANALYSIS_PERSISTENCE_FAILED: "error.AI_ANALYSIS_PERSISTENCE_FAILED",
  INVALID_AI_INSIGHTS_REQUEST: "error.INVALID_AI_INSIGHTS_REQUEST",
  AI_NEWS_INSIGHTS_LOAD_FAILED: "error.AI_NEWS_INSIGHTS_LOAD_FAILED",
  INVALID_PREMARKET_AI_REQUEST: "error.INVALID_PREMARKET_AI_REQUEST",
  PREMARKET_AI_CONTEXT_FAILED: "error.PREMARKET_AI_CONTEXT_FAILED",
  PREMARKET_AI_TIMEOUT: "error.PREMARKET_AI_TIMEOUT",
  PREMARKET_AI_RATE_LIMITED: "error.PREMARKET_AI_RATE_LIMITED",
  PREMARKET_AI_INVALID_OUTPUT: "error.PREMARKET_AI_INVALID_OUTPUT",
  PREMARKET_AI_INSUFFICIENT_CONTEXT: "error.PREMARKET_AI_INSUFFICIENT_CONTEXT",
  PREMARKET_AI_FAILED: "error.PREMARKET_AI_FAILED",
} as const satisfies Record<string, TranslationKey>;

export type AppErrorCode = keyof typeof ERROR_TRANSLATION_KEYS;

export function isAppErrorCode(value: unknown): value is AppErrorCode {
  return typeof value === "string" && value in ERROR_TRANSLATION_KEYS;
}

type QueryErrorShape = {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
};

export function getQueryErrorText(error: QueryErrorShape | null): string {
  return [error?.message, error?.details, error?.hint]
    .filter((value): value is string => typeof value === "string")
    .join("\n");
}

export function isQueryNetworkError(error: QueryErrorShape | null): boolean {
  const code = typeof error?.code === "string" ? error.code.trim() : String(error?.code ?? "");
  if (code) {
    return false;
  }

  return /fetcherror|failed to fetch|fetch failed|networkerror|network request failed|load failed/i.test(
    getQueryErrorText(error),
  );
}

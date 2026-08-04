import type { TranslationKey } from "@/i18n/get-dictionary";

export const ERROR_TRANSLATION_KEYS = {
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
  PLAN_NOT_FOUND: "error.PLAN_NOT_FOUND",
  PLAN_FROZEN: "error.PLAN_FROZEN",
} as const satisfies Record<string, TranslationKey>;

export type AppErrorCode = keyof typeof ERROR_TRANSLATION_KEYS;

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

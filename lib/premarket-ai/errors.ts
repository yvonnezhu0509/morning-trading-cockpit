import type { AppErrorCode } from "@/lib/app-errors";

export type PremarketAiErrorCode = Extract<
  AppErrorCode,
  | "UNAUTHORIZED"
  | "INVALID_PREMARKET_AI_REQUEST"
  | "PREMARKET_AI_CONTEXT_FAILED"
  | "OPENAI_NOT_CONFIGURED"
  | "PREMARKET_AI_TIMEOUT"
  | "PREMARKET_AI_RATE_LIMITED"
  | "PREMARKET_AI_INVALID_OUTPUT"
  | "PREMARKET_AI_INSUFFICIENT_CONTEXT"
  | "PREMARKET_AI_FAILED"
>;

const HTTP_STATUS: Record<PremarketAiErrorCode, number> = {
  UNAUTHORIZED: 401,
  INVALID_PREMARKET_AI_REQUEST: 400,
  PREMARKET_AI_CONTEXT_FAILED: 500,
  OPENAI_NOT_CONFIGURED: 503,
  PREMARKET_AI_TIMEOUT: 504,
  PREMARKET_AI_RATE_LIMITED: 429,
  PREMARKET_AI_INVALID_OUTPUT: 502,
  PREMARKET_AI_INSUFFICIENT_CONTEXT: 422,
  PREMARKET_AI_FAILED: 502,
};

export class PremarketAiError extends Error {
  constructor(
    readonly code: PremarketAiErrorCode,
    readonly inputTokens = 0,
    readonly outputTokens = 0,
  ) {
    super(code);
    this.name = "PremarketAiError";
  }
}

export function getPremarketAiErrorStatus(code: PremarketAiErrorCode): number {
  return HTTP_STATUS[code];
}

export function normalizePremarketAiError(error: unknown): PremarketAiError {
  return error instanceof PremarketAiError
    ? error
    : new PremarketAiError("PREMARKET_AI_FAILED");
}

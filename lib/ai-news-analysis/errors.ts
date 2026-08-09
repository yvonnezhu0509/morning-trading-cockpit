import type { AppErrorCode } from "@/lib/app-errors";

export type AiNewsAnalysisErrorCode = Extract<
  AppErrorCode,
  | "UNAUTHORIZED"
  | "INVALID_AI_ANALYSIS_REQUEST"
  | "INVALID_AI_BATCH_REQUEST"
  | "AI_BATCH_TOO_LARGE"
  | "NEWS_ITEM_NOT_FOUND"
  | "OPENAI_NOT_CONFIGURED"
  | "AI_ANALYSIS_TIMEOUT"
  | "AI_ANALYSIS_RATE_LIMITED"
  | "AI_ANALYSIS_FAILED"
  | "AI_ANALYSIS_PERSISTENCE_FAILED"
>;

const ERROR_HTTP_STATUS: Record<AiNewsAnalysisErrorCode, number> = {
  UNAUTHORIZED: 401,
  INVALID_AI_ANALYSIS_REQUEST: 400,
  INVALID_AI_BATCH_REQUEST: 400,
  AI_BATCH_TOO_LARGE: 400,
  NEWS_ITEM_NOT_FOUND: 404,
  OPENAI_NOT_CONFIGURED: 503,
  AI_ANALYSIS_TIMEOUT: 504,
  AI_ANALYSIS_RATE_LIMITED: 429,
  AI_ANALYSIS_FAILED: 502,
  AI_ANALYSIS_PERSISTENCE_FAILED: 500,
};

export class AiNewsAnalysisError extends Error {
  constructor(
    readonly code: AiNewsAnalysisErrorCode,
    readonly inputTokens = 0,
    readonly outputTokens = 0,
  ) {
    super(code);
    this.name = "AiNewsAnalysisError";
  }
}

export function getAiNewsAnalysisErrorStatus(code: AiNewsAnalysisErrorCode): number {
  return ERROR_HTTP_STATUS[code];
}

export function normalizeAiNewsAnalysisError(error: unknown): AiNewsAnalysisError {
  return error instanceof AiNewsAnalysisError
    ? error
    : new AiNewsAnalysisError("AI_ANALYSIS_FAILED");
}

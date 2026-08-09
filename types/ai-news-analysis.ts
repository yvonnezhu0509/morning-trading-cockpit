export const AI_NEWS_ANALYSIS_RUN_STATUSES = [
  "running",
  "succeeded",
  "partially_succeeded",
  "failed",
] as const;

export const AI_NEWS_ANALYSIS_STATUSES = ["succeeded", "failed"] as const;

export const AI_NEWS_DIRECTIONS = [
  "bullish",
  "bearish",
  "mixed",
  "neutral",
  "unclear",
] as const;

export const AI_NEWS_TIME_HORIZONS = [
  "intraday",
  "one_to_three_days",
  "one_to_two_weeks",
  "longer_term",
  "unclear",
] as const;

export const AI_NEWS_NOVELTIES = [
  "new_development",
  "follow_up",
  "repeated_background",
  "unclear",
] as const;

export const AI_NEWS_EXPECTED_VOLATILITIES = [
  "low",
  "medium",
  "high",
  "unclear",
] as const;

export type AiNewsAnalysisRunStatus =
  (typeof AI_NEWS_ANALYSIS_RUN_STATUSES)[number];
export type AiNewsAnalysisStatus = (typeof AI_NEWS_ANALYSIS_STATUSES)[number];
export type AiNewsDirection = (typeof AI_NEWS_DIRECTIONS)[number];
export type AiNewsTimeHorizon = (typeof AI_NEWS_TIME_HORIZONS)[number];
export type AiNewsNovelty = (typeof AI_NEWS_NOVELTIES)[number];
export type AiNewsExpectedVolatility =
  (typeof AI_NEWS_EXPECTED_VOLATILITIES)[number];

export type AiNewsAnalysisLocale = "en-US" | "zh-CN";

export type AiNewsAnalysisOutput = {
  event_type: string;
  summary: string;
  what_changed: string;
  trading_relevance: string;
  direction: AiNewsDirection;
  importance_score: number;
  confidence_score: number;
  time_horizon: AiNewsTimeHorizon;
  novelty: AiNewsNovelty;
  expected_volatility: AiNewsExpectedVolatility;
  affected_tickers: string[];
  facts: string[];
  inferences: string[];
  risks: string[];
  needs_review: boolean;
};

export type AiNewsJsonValue =
  | string
  | number
  | boolean
  | null
  | AiNewsJsonValue[]
  | { [key: string]: AiNewsJsonValue };

export type AiNewsAnalysisRun = {
  id: string;
  user_id: string;
  status: AiNewsAnalysisRunStatus;
  model: string;
  prompt_version: string;
  requested_count: number;
  succeeded_count: number;
  skipped_count: number;
  failed_count: number;
  input_tokens: number;
  output_tokens: number;
  error_message: string | null;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AiNewsAnalysis = {
  id: string;
  user_id: string;
  news_item_id: string;
  analysis_run_id: string | null;
  status: AiNewsAnalysisStatus;
  model: string;
  prompt_version: string;
  analysis_locale: AiNewsAnalysisLocale;
  event_type: string | null;
  summary: string | null;
  what_changed: string | null;
  trading_relevance: string | null;
  direction: AiNewsDirection | null;
  importance_score: number | null;
  confidence_score: number | null;
  time_horizon: AiNewsTimeHorizon | null;
  novelty: AiNewsNovelty | null;
  expected_volatility: AiNewsExpectedVolatility | null;
  affected_tickers: string[];
  facts: string[];
  inferences: string[];
  risks: string[];
  needs_review: boolean;
  input_hash: string;
  input_tokens: number;
  output_tokens: number;
  error_message: string | null;
  analyzed_at: string;
  created_at: string;
  updated_at: string;
};

export type AiNewsAnalysisBatchSummary = {
  requestedCount: number;
  succeededCount: number;
  skippedCount: number;
  failedCount: number;
  inputTokens: number;
  outputTokens: number;
};

export type AiNewsAnalysisBatchResult =
  | {
      newsItemId: string;
      status: "succeeded";
      cached: false;
      analysis: AiNewsAnalysis;
    }
  | {
      newsItemId: string;
      status: "cached";
      cached: true;
      analysis: AiNewsAnalysis;
    }
  | {
      newsItemId: string;
      status: "failed";
      cached: false;
      errorCode: string;
    };

export type AnalyzeAiNewsBatchResult = {
  ok: true;
  run: AiNewsAnalysisRun | null;
  summary: AiNewsAnalysisBatchSummary;
  results: AiNewsAnalysisBatchResult[];
};

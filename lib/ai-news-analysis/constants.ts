export const DEFAULT_NEWS_ANALYSIS_MODEL = "gpt-4.1-mini";
export const NEWS_ANALYSIS_PROMPT_VERSION = "news-analysis-v5";
export const NEWS_ANALYSIS_MAX_OUTPUT_TOKENS = 900;
export const MAX_AI_NEWS_BATCH_SIZE = 10;
export const AI_NEWS_BATCH_CONCURRENCY = 2;

export const AI_NEWS_EVENT_TYPES = [
  "company_earnings",
  "company_guidance",
  "product_launch",
  "partnership_or_order",
  "merger_or_acquisition",
  "regulatory_or_legal",
  "management_change",
  "analyst_action",
  "macro_or_industry_event",
  "market_commentary",
  "etf_or_stock_recommendation",
  "promotional_content",
  "unclear",
] as const;

export const NEWS_INPUT_LIMITS = {
  title: 500,
  summary: 6_000,
  sourceName: 200,
  sourceUrl: 2_000,
  category: 200,
} as const;

export function getNewsAnalysisModel(): string {
  return process.env.OPENAI_NEWS_ANALYSIS_MODEL?.trim() || DEFAULT_NEWS_ANALYSIS_MODEL;
}

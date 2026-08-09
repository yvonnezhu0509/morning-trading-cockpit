export const DEFAULT_PREMARKET_AI_MODEL = "gpt-4.1-mini";
export const PREMARKET_AI_PROMPT_VERSION = "premarket-draft-v1";
export const PREMARKET_AI_MAX_OUTPUT_TOKENS = 5_000;
export const PREMARKET_AI_MAX_FOCUS_STOCKS = 10;
export const PREMARKET_AI_MAX_NEWS_ITEMS = 50;
export const PREMARKET_AI_MAX_RESEARCH_ITEMS = 30;
export const PREMARKET_AI_BACKGROUND_NEWS_LIMIT = 5;

export function getPremarketAiModel(): string {
  return process.env.OPENAI_PREMARKET_DRAFT_MODEL?.trim() || DEFAULT_PREMARKET_AI_MODEL;
}

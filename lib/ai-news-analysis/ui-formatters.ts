import type { Dictionary, TranslationKey } from "@/i18n/get-dictionary";
import type {
  AiNewsAnalysisLocale,
  AiNewsDirection,
  AiNewsExpectedVolatility,
  AiNewsNovelty,
  AiNewsTimeHorizon,
} from "@/types/ai-news-analysis";

const directionKeys = {
  bullish: "news.ai.direction.bullish",
  bearish: "news.ai.direction.bearish",
  mixed: "news.ai.direction.mixed",
  neutral: "news.ai.direction.neutral",
  unclear: "news.ai.direction.unclear",
} as const satisfies Record<AiNewsDirection, TranslationKey>;

const timeHorizonKeys = {
  intraday: "news.ai.timeHorizon.intraday",
  one_to_three_days: "news.ai.timeHorizon.one_to_three_days",
  one_to_two_weeks: "news.ai.timeHorizon.one_to_two_weeks",
  longer_term: "news.ai.timeHorizon.longer_term",
  unclear: "news.ai.timeHorizon.unclear",
} as const satisfies Record<AiNewsTimeHorizon, TranslationKey>;

const noveltyKeys = {
  new_development: "news.ai.novelty.new_development",
  follow_up: "news.ai.novelty.follow_up",
  repeated_background: "news.ai.novelty.repeated_background",
  unclear: "news.ai.novelty.unclear",
} as const satisfies Record<AiNewsNovelty, TranslationKey>;

const volatilityKeys = {
  low: "news.ai.volatility.low",
  medium: "news.ai.volatility.medium",
  high: "news.ai.volatility.high",
  unclear: "news.ai.volatility.unclear",
} as const satisfies Record<AiNewsExpectedVolatility, TranslationKey>;

const eventTypeKeys: Record<string, TranslationKey> = {
  company_earnings: "news.ai.eventType.company_earnings",
  company_guidance: "news.ai.eventType.company_guidance",
  product_launch: "news.ai.eventType.product_launch",
  partnership_or_order: "news.ai.eventType.partnership_or_order",
  merger_or_acquisition: "news.ai.eventType.merger_or_acquisition",
  regulatory_or_legal: "news.ai.eventType.regulatory_or_legal",
  management_change: "news.ai.eventType.management_change",
  analyst_action: "news.ai.eventType.analyst_action",
  macro_or_industry_event: "news.ai.eventType.macro_or_industry_event",
  market_commentary: "news.ai.eventType.market_commentary",
  etf_or_stock_recommendation: "news.ai.eventType.etf_or_stock_recommendation",
  promotional_content: "news.ai.eventType.promotional_content",
  unclear: "news.ai.eventType.unclear",
};

export function formatAiNewsDirection(
  value: AiNewsDirection,
  dictionary: Dictionary,
): string {
  return dictionary[directionKeys[value]];
}

export function formatAiNewsTimeHorizon(
  value: AiNewsTimeHorizon,
  dictionary: Dictionary,
): string {
  return dictionary[timeHorizonKeys[value]];
}

export function formatAiNewsNovelty(
  value: AiNewsNovelty,
  dictionary: Dictionary,
): string {
  return dictionary[noveltyKeys[value]];
}

export function formatAiNewsVolatility(
  value: AiNewsExpectedVolatility,
  dictionary: Dictionary,
): string {
  return dictionary[volatilityKeys[value]];
}

export function formatAiNewsEventType(value: string, dictionary: Dictionary): string {
  const translationKey = eventTypeKeys[value];
  if (translationKey) return dictionary[translationKey];
  return value.replace(/_+/g, " ").replace(/\s+/g, " ").trim() || dictionary["news.ai.eventType.unclear"];
}

export function formatAiNewsScore(value: number): string {
  return `${value} / 100`;
}

export function formatAffectedTickersEmpty(dictionary: Dictionary): string {
  return dictionary["news.ai.noGroundedTickers"];
}

export function formatAnalysisCacheStatus(cached: boolean, dictionary: Dictionary): string {
  return dictionary[cached ? "news.ai.cached" : "news.ai.newlyAnalyzed"];
}

export function formatAnalysisLocale(locale: AiNewsAnalysisLocale): string {
  return locale === "zh-CN" ? "简体中文" : "English";
}

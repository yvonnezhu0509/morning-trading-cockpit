import { isAppErrorCode, type AppErrorCode } from "@/lib/app-errors";
import type {
  AiNewsAnalysisLocale,
  AiNewsInsightRecord,
  AiNewsInsights,
  AiNewsTickerImpact,
} from "@/types/ai-news-analysis";

export class AiNewsInsightsClientError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "AiNewsInsightsClientError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0;
}

function isScore(value: unknown): value is number {
  return isNonNegativeInteger(value) && value <= 100;
}

function isDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function mapInsightRecord(
  value: unknown,
  locale: AiNewsAnalysisLocale,
): AiNewsInsightRecord | null {
  if (
    !isRecord(value) ||
    typeof value.analysisId !== "string" ||
    typeof value.newsItemId !== "string" ||
    typeof value.title !== "string" ||
    (value.url !== null && typeof value.url !== "string") ||
    typeof value.sourceName !== "string" ||
    !isDateString(value.publishedAt) ||
    !isStringArray(value.newsTickers) ||
    typeof value.eventType !== "string" ||
    typeof value.summary !== "string" ||
    typeof value.whatChanged !== "string" ||
    typeof value.tradingRelevance !== "string" ||
    !["bullish", "bearish", "mixed", "neutral", "unclear"].includes(String(value.direction)) ||
    !isScore(value.importanceScore) ||
    !isScore(value.confidenceScore) ||
    !["intraday", "one_to_three_days", "one_to_two_weeks", "longer_term", "unclear"].includes(String(value.timeHorizon)) ||
    !["new_development", "follow_up", "repeated_background", "unclear"].includes(String(value.novelty)) ||
    !["low", "medium", "high", "unclear"].includes(String(value.expectedVolatility)) ||
    !isStringArray(value.affectedTickers) ||
    typeof value.needsReview !== "boolean" ||
    value.analysisLocale !== locale ||
    !isDateString(value.analyzedAt)
  ) return null;

  return value as unknown as AiNewsInsightRecord;
}

function mapTickerImpact(value: unknown): AiNewsTickerImpact | null {
  if (
    !isRecord(value) ||
    typeof value.ticker !== "string" ||
    !isNonNegativeInteger(value.eventCount) ||
    !isScore(value.maxImportance) ||
    typeof value.avgImportance !== "number" ||
    !Number.isFinite(value.avgImportance) ||
    value.avgImportance < 0 ||
    value.avgImportance > 100 ||
    !isNonNegativeInteger(value.bullishCount) ||
    !isNonNegativeInteger(value.bearishCount) ||
    !isNonNegativeInteger(value.mixedCount) ||
    !isNonNegativeInteger(value.neutralOrUnclearCount) ||
    !isNonNegativeInteger(value.highVolatilityCount)
  ) return null;
  return value as unknown as AiNewsTickerImpact;
}

function mapInsights(
  value: unknown,
  locale: AiNewsAnalysisLocale,
): AiNewsInsights | null {
  if (
    !isRecord(value) ||
    value.locale !== locale ||
    typeof value.pacificDate !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.pacificDate) ||
    !isRecord(value.overview) ||
    !isRecord(value.overview.directions) ||
    !isNonNegativeInteger(value.overview.analyzedCount) ||
    !isNonNegativeInteger(value.overview.highImportanceCount) ||
    !isNonNegativeInteger(value.overview.highVolatilityCount) ||
    !isNonNegativeInteger(value.overview.reviewCount) ||
    !isNonNegativeInteger(value.overview.directions.bullish) ||
    !isNonNegativeInteger(value.overview.directions.bearish) ||
    !isNonNegativeInteger(value.overview.directions.mixed) ||
    !isNonNegativeInteger(value.overview.directions.neutralOrUnclear) ||
    !Array.isArray(value.topEvents) ||
    !Array.isArray(value.actionableResearch) ||
    !isNonNegativeInteger(value.lowSignalCount) ||
    !Array.isArray(value.tickerImpact)
  ) return null;

  const topEvents = value.topEvents.map((item) => mapInsightRecord(item, locale));
  const actionableResearch = value.actionableResearch.map((item) =>
    mapInsightRecord(item, locale),
  );
  const tickerImpact = value.tickerImpact.map(mapTickerImpact);
  if (
    topEvents.some((item) => item === null) ||
    actionableResearch.some((item) => item === null) ||
    tickerImpact.some((item) => item === null)
  ) return null;

  return {
    locale,
    pacificDate: value.pacificDate,
    overview: {
      analyzedCount: value.overview.analyzedCount,
      highImportanceCount: value.overview.highImportanceCount,
      highVolatilityCount: value.overview.highVolatilityCount,
      reviewCount: value.overview.reviewCount,
      directions: {
        bullish: value.overview.directions.bullish,
        bearish: value.overview.directions.bearish,
        mixed: value.overview.directions.mixed,
        neutralOrUnclear: value.overview.directions.neutralOrUnclear,
      },
    },
    topEvents: topEvents as AiNewsInsightRecord[],
    actionableResearch: actionableResearch as AiNewsInsightRecord[],
    lowSignalCount: value.lowSignalCount,
    tickerImpact: tickerImpact as AiNewsTickerImpact[],
  };
}

function responseErrorCode(value: unknown): AppErrorCode {
  if (!isRecord(value)) return "AI_NEWS_INSIGHTS_LOAD_FAILED";
  return isAppErrorCode(value.code)
    ? value.code
    : "AI_NEWS_INSIGHTS_LOAD_FAILED";
}

export async function requestAiNewsInsights(input: {
  locale: AiNewsAnalysisLocale;
  signal: AbortSignal;
}): Promise<AiNewsInsights> {
  try {
    const response = await fetch(
      `/api/ai/news/insights?locale=${encodeURIComponent(input.locale)}`,
      {
        credentials: "same-origin",
        cache: "no-store",
        signal: input.signal,
      },
    );
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      throw new AiNewsInsightsClientError(responseErrorCode(payload));
    }
    if (!isRecord(payload) || payload.ok !== true) {
      throw new AiNewsInsightsClientError("AI_NEWS_INSIGHTS_LOAD_FAILED");
    }
    const insights = mapInsights(payload.insights, input.locale);
    if (!insights) {
      throw new AiNewsInsightsClientError("AI_NEWS_INSIGHTS_LOAD_FAILED");
    }
    return insights;
  } catch (error) {
    if (error instanceof AiNewsInsightsClientError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new AiNewsInsightsClientError("NETWORK_ERROR");
  }
}

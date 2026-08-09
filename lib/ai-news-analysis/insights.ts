import type {
  AiNewsAnalysisLocale,
  AiNewsInsightRecord,
  AiNewsInsights,
  AiNewsTickerImpact,
} from "@/types/ai-news-analysis";

const LOW_SIGNAL_EVENT_TYPES = new Set([
  "market_commentary",
  "etf_or_stock_recommendation",
  "promotional_content",
]);

const ACTIONABLE_NOVELTIES = new Set(["new_development", "follow_up"]);
export const MIN_TOP_EVENT_IMPORTANCE = 40;

const VOLATILITY_PRIORITY = {
  high: 3,
  medium: 2,
  low: 1,
  unclear: 0,
} as const;

export function createEmptyAiNewsInsights(
  locale: AiNewsAnalysisLocale,
  pacificDate: string,
): AiNewsInsights {
  return {
    locale,
    pacificDate,
    overview: {
      analyzedCount: 0,
      highImportanceCount: 0,
      highVolatilityCount: 0,
      reviewCount: 0,
      directions: {
        bullish: 0,
        bearish: 0,
        mixed: 0,
        neutralOrUnclear: 0,
      },
    },
    topEvents: [],
    actionableResearch: [],
    lowSignalCount: 0,
    tickerImpact: [],
  };
}

export function compareAiNewsInsightRecords(
  left: AiNewsInsightRecord,
  right: AiNewsInsightRecord,
): number {
  return (
    right.importanceScore - left.importanceScore ||
    VOLATILITY_PRIORITY[right.expectedVolatility] -
      VOLATILITY_PRIORITY[left.expectedVolatility] ||
    right.confidenceScore - left.confidenceScore ||
    Date.parse(right.publishedAt) - Date.parse(left.publishedAt) ||
    left.newsItemId.localeCompare(right.newsItemId, "en-US")
  );
}

export function isActionableAiNewsInsight(item: AiNewsInsightRecord): boolean {
  return (
    item.importanceScore >= 50 &&
    item.confidenceScore >= 50 &&
    ACTIONABLE_NOVELTIES.has(item.novelty) &&
    !LOW_SIGNAL_EVENT_TYPES.has(item.eventType)
  );
}

export function isLowSignalAiNewsInsight(item: AiNewsInsightRecord): boolean {
  return (
    LOW_SIGNAL_EVENT_TYPES.has(item.eventType) ||
    item.novelty === "repeated_background"
  );
}

function latestAnalysisPerNewsItem(
  records: readonly AiNewsInsightRecord[],
  locale: AiNewsAnalysisLocale,
): AiNewsInsightRecord[] {
  const latest = new Map<string, AiNewsInsightRecord>();

  for (const record of records) {
    if (record.analysisLocale !== locale) continue;
    const current = latest.get(record.newsItemId);
    if (
      !current ||
      Date.parse(record.analyzedAt) > Date.parse(current.analyzedAt) ||
      (record.analyzedAt === current.analyzedAt &&
        record.analysisId.localeCompare(current.analysisId, "en-US") > 0)
    ) {
      latest.set(record.newsItemId, record);
    }
  }

  return [...latest.values()];
}

function aggregateTickerImpact(
  records: readonly AiNewsInsightRecord[],
): AiNewsTickerImpact[] {
  type MutableTickerImpact = AiNewsTickerImpact & { importanceTotal: number };
  const impacts = new Map<string, MutableTickerImpact>();

  for (const record of records) {
    const tickers = new Set(
      record.affectedTickers
        .map((ticker) => ticker.trim().toUpperCase())
        .filter(Boolean),
    );

    for (const ticker of tickers) {
      const impact = impacts.get(ticker) ?? {
        ticker,
        eventCount: 0,
        maxImportance: 0,
        avgImportance: 0,
        bullishCount: 0,
        bearishCount: 0,
        mixedCount: 0,
        neutralOrUnclearCount: 0,
        highVolatilityCount: 0,
        importanceTotal: 0,
      };
      impact.eventCount += 1;
      impact.importanceTotal += record.importanceScore;
      impact.maxImportance = Math.max(impact.maxImportance, record.importanceScore);
      if (record.direction === "bullish") impact.bullishCount += 1;
      else if (record.direction === "bearish") impact.bearishCount += 1;
      else if (record.direction === "mixed") impact.mixedCount += 1;
      else impact.neutralOrUnclearCount += 1;
      if (record.expectedVolatility === "high") impact.highVolatilityCount += 1;
      impacts.set(ticker, impact);
    }
  }

  return [...impacts.values()]
    .map(({ importanceTotal, ...impact }) => ({
      ...impact,
      avgImportance: Number((importanceTotal / impact.eventCount).toFixed(1)),
    }))
    .sort(
      (left, right) =>
        right.maxImportance - left.maxImportance ||
        right.eventCount - left.eventCount ||
        right.avgImportance - left.avgImportance ||
        left.ticker.localeCompare(right.ticker, "en-US"),
    )
    .slice(0, 8);
}

export function buildAiNewsInsights(input: {
  records: readonly AiNewsInsightRecord[];
  locale: AiNewsAnalysisLocale;
  pacificDate: string;
}): AiNewsInsights {
  const records = latestAnalysisPerNewsItem(input.records, input.locale);
  if (records.length === 0) {
    return createEmptyAiNewsInsights(input.locale, input.pacificDate);
  }

  const sorted = [...records].sort(compareAiNewsInsightRecords);
  const insights = createEmptyAiNewsInsights(input.locale, input.pacificDate);
  insights.overview.analyzedCount = records.length;

  for (const record of records) {
    if (record.importanceScore >= 70) insights.overview.highImportanceCount += 1;
    if (record.expectedVolatility === "high") insights.overview.highVolatilityCount += 1;
    if (record.needsReview) insights.overview.reviewCount += 1;
    if (record.direction === "bullish") insights.overview.directions.bullish += 1;
    else if (record.direction === "bearish") insights.overview.directions.bearish += 1;
    else if (record.direction === "mixed") insights.overview.directions.mixed += 1;
    else insights.overview.directions.neutralOrUnclear += 1;
    if (isLowSignalAiNewsInsight(record)) insights.lowSignalCount += 1;
  }

  insights.topEvents = sorted
    .filter((record) => record.importanceScore >= MIN_TOP_EVENT_IMPORTANCE)
    .slice(0, 5);
  insights.actionableResearch = sorted
    .filter(isActionableAiNewsInsight)
    .slice(0, 5);
  insights.tickerImpact = aggregateTickerImpact(records);
  return insights;
}

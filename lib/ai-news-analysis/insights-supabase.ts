import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getNewsAnalysisModel, NEWS_ANALYSIS_PROMPT_VERSION } from "@/lib/ai-news-analysis/constants";
import { buildAiNewsInsights } from "@/lib/ai-news-analysis/insights";
import { getPacificDate, getPacificDateUtcRange } from "@/lib/pacific-date";
import { createClient } from "@/lib/supabase/server";
import type {
  AiNewsAnalysisLocale,
  AiNewsDirection,
  AiNewsExpectedVolatility,
  AiNewsInsightRecord,
  AiNewsInsights,
  AiNewsNovelty,
  AiNewsTimeHorizon,
} from "@/types/ai-news-analysis";

const NEWS_COLUMNS = "id,title,url,published_at,source_name,tickers";
const ANALYSIS_COLUMNS =
  "id,news_item_id,event_type,summary,what_changed,trading_relevance,direction,importance_score,confidence_score,time_horizon,novelty,expected_volatility,affected_tickers,needs_review,analysis_locale,analyzed_at";
const NEWS_QUERY_PAGE_SIZE = 500;
const ANALYSIS_ID_CHUNK_SIZE = 100;

type InsightsContext = { supabase: SupabaseClient; userId: string };
type NewsRow = {
  id: string;
  title: string;
  url: string | null;
  publishedAt: string;
  sourceName: string;
  tickers: string[];
};

export type AiNewsInsightsServerErrorCode =
  | "UNAUTHORIZED"
  | "AI_NEWS_INSIGHTS_LOAD_FAILED";

export class AiNewsInsightsServerError extends Error {
  constructor(readonly code: AiNewsInsightsServerErrorCode) {
    super(code);
    this.name = "AiNewsInsightsServerError";
  }
}

function loadError(): AiNewsInsightsServerError {
  return new AiNewsInsightsServerError("AI_NEWS_INSIGHTS_LOAD_FAILED");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function stringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isScore(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 100;
}

function mapNewsRow(value: unknown): NewsRow | null {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.title !== "string" ||
    (value.url !== null && typeof value.url !== "string") ||
    !isDateString(value.published_at) ||
    typeof value.source_name !== "string" ||
    !stringArray(value.tickers)
  ) return null;

  return {
    id: value.id,
    title: value.title,
    url: value.url,
    publishedAt: value.published_at,
    sourceName: value.source_name,
    tickers: value.tickers,
  };
}

function mapAnalysisRow(
  value: unknown,
  news: NewsRow,
  locale: AiNewsAnalysisLocale,
): AiNewsInsightRecord | null {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    value.news_item_id !== news.id ||
    typeof value.event_type !== "string" ||
    typeof value.summary !== "string" ||
    typeof value.what_changed !== "string" ||
    typeof value.trading_relevance !== "string" ||
    !["bullish", "bearish", "mixed", "neutral", "unclear"].includes(String(value.direction)) ||
    !isScore(value.importance_score) ||
    !isScore(value.confidence_score) ||
    !["intraday", "one_to_three_days", "one_to_two_weeks", "longer_term", "unclear"].includes(String(value.time_horizon)) ||
    !["new_development", "follow_up", "repeated_background", "unclear"].includes(String(value.novelty)) ||
    !["low", "medium", "high", "unclear"].includes(String(value.expected_volatility)) ||
    !stringArray(value.affected_tickers) ||
    typeof value.needs_review !== "boolean" ||
    value.analysis_locale !== locale ||
    !isDateString(value.analyzed_at)
  ) return null;

  return {
    analysisId: value.id,
    newsItemId: news.id,
    title: news.title,
    url: news.url,
    sourceName: news.sourceName,
    publishedAt: news.publishedAt,
    newsTickers: news.tickers,
    eventType: value.event_type,
    summary: value.summary,
    whatChanged: value.what_changed,
    tradingRelevance: value.trading_relevance,
    direction: value.direction as AiNewsDirection,
    importanceScore: value.importance_score,
    confidenceScore: value.confidence_score,
    timeHorizon: value.time_horizon as AiNewsTimeHorizon,
    novelty: value.novelty as AiNewsNovelty,
    expectedVolatility: value.expected_volatility as AiNewsExpectedVolatility,
    affectedTickers: value.affected_tickers,
    needsReview: value.needs_review,
    analysisLocale: locale,
    analyzedAt: value.analyzed_at,
  };
}

async function getInsightsContext(): Promise<InsightsContext> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new AiNewsInsightsServerError("UNAUTHORIZED");
  }
  return { supabase, userId: data.user.id };
}

async function listPacificDateNews(
  context: InsightsContext,
  start: string,
  endExclusive: string,
): Promise<NewsRow[]> {
  const rows: NewsRow[] = [];

  for (let from = 0; ; from += NEWS_QUERY_PAGE_SIZE) {
    const { data, error } = await context.supabase
      .from("news_items")
      .select(NEWS_COLUMNS)
      .eq("user_id", context.userId)
      .gte("published_at", start)
      .lt("published_at", endExclusive)
      .order("published_at", { ascending: false })
      .order("id", { ascending: true })
      .range(from, from + NEWS_QUERY_PAGE_SIZE - 1);
    if (error || !Array.isArray(data)) throw loadError();

    for (const value of data) {
      const row = mapNewsRow(value);
      if (!row) throw loadError();
      rows.push(row);
    }
    if (data.length < NEWS_QUERY_PAGE_SIZE) break;
  }

  return rows;
}

async function listCurrentAnalyses(
  context: InsightsContext,
  newsRows: readonly NewsRow[],
  locale: AiNewsAnalysisLocale,
): Promise<AiNewsInsightRecord[]> {
  const records: AiNewsInsightRecord[] = [];
  const newsById = new Map(newsRows.map((news) => [news.id, news]));
  const newsIds = [...newsById.keys()];
  const model = getNewsAnalysisModel();

  for (let from = 0; from < newsIds.length; from += ANALYSIS_ID_CHUNK_SIZE) {
    const idChunk = newsIds.slice(from, from + ANALYSIS_ID_CHUNK_SIZE);
    const { data, error } = await context.supabase
      .from("ai_news_analyses")
      .select(ANALYSIS_COLUMNS)
      .eq("user_id", context.userId)
      .eq("status", "succeeded")
      .eq("model", model)
      .eq("prompt_version", NEWS_ANALYSIS_PROMPT_VERSION)
      .eq("analysis_locale", locale)
      .in("news_item_id", idChunk);
    if (error || !Array.isArray(data)) throw loadError();

    for (const value of data) {
      if (!isRecord(value) || typeof value.news_item_id !== "string") {
        throw loadError();
      }
      const news = newsById.get(value.news_item_id);
      if (!news) continue;
      const record = mapAnalysisRow(value, news, locale);
      if (record) records.push(record);
    }
  }

  return records;
}

export async function getAiNewsInsights(
  locale: AiNewsAnalysisLocale,
): Promise<AiNewsInsights> {
  const context = await getInsightsContext();
  const pacificDate = getPacificDate();
  const { start, endExclusive } = getPacificDateUtcRange(pacificDate);
  const newsRows = await listPacificDateNews(context, start, endExclusive);
  if (newsRows.length === 0) {
    return buildAiNewsInsights({ records: [], locale, pacificDate });
  }
  const records = await listCurrentAnalyses(context, newsRows, locale);
  return buildAiNewsInsights({ records, locale, pacificDate });
}

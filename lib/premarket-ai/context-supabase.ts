import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getNewsAnalysisModel, NEWS_ANALYSIS_PROMPT_VERSION } from "@/lib/ai-news-analysis/constants";
import { MARKET_CONTEXT_UNIVERSE } from "@/lib/market-context/constants";
import { getMarketContextSnapshot } from "@/lib/market-context/service";
import {
  PREMARKET_AI_BACKGROUND_NEWS_LIMIT,
  PREMARKET_AI_MAX_NEWS_ITEMS,
  PREMARKET_AI_MAX_RESEARCH_ITEMS,
} from "@/lib/premarket-ai/constants";
import {
  selectPremarketAiNewsItems,
  selectPremarketAiResearchItems,
} from "@/lib/premarket-ai/context";
import { PremarketAiError } from "@/lib/premarket-ai/errors";
import {
  normalizeMarketContextForPremarketAi,
  unavailablePremarketAiMarketContext,
} from "@/lib/premarket-ai/market-context";
import { getPacificDate, getPacificDateTimeUtc } from "@/lib/pacific-date";
import { createClient } from "@/lib/supabase/server";
import type {
  PremarketAiContext,
  PremarketAiExistingPlan,
  PremarketAiExistingPlanItem,
  PremarketAiLocale,
  PremarketAiMarketContext,
  PremarketAiNewsContextItem,
  PremarketAiResearchContextItem,
  PremarketAiWatchlistContextItem,
} from "@/types/premarket-ai";

const WATCHLIST_COLUMNS = "ticker,company_name,sector,priority,notes";
const PLAN_COLUMNS = "id,status,market_regime,market_summary,focus_themes,key_risks";
const PLAN_ITEM_COLUMNS = "ticker,classification,direction,importance_score,catalyst_summary,what_changed,bull_case,bear_case,trigger_conditions,invalidation_conditions,do_not_trade_conditions";
const RESEARCH_COLUMNS = "id,title,content,item_type,tickers,sector,direction,confidence,source_name,ai_question,status,created_at";
const NEWS_COLUMNS = "id,title,published_at,source_name,tickers";
const ANALYSIS_COLUMNS = "id,news_item_id,event_type,summary,what_changed,trading_relevance,direction,importance_score,confidence_score,time_horizon,novelty,expected_volatility,affected_tickers,needs_review";
const QUERY_PAGE_SIZE = 500;
const ID_CHUNK_SIZE = 100;

type ContextAuth = { supabase: SupabaseClient; userId: string };
type NewsRow = { id: string; title: string; publishedAt: string; sourceName: string; tickers: string[] };

function contextError(): PremarketAiError {
  return new PremarketAiError("PREMARKET_AI_CONTEXT_FAILED");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value.trim() : null;
}

function stringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function dateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function score(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 100;
}

function normalizeTickers(values: readonly string[]): string[] {
  return [...new Set(values.map((value) => value.trim().toUpperCase()).filter(Boolean))];
}

async function authenticatedContext(): Promise<ContextAuth> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new PremarketAiError("UNAUTHORIZED");
  return { supabase, userId: data.user.id };
}

async function loadMarketContext(): Promise<PremarketAiMarketContext> {
  try {
    return normalizeMarketContextForPremarketAi(
      await getMarketContextSnapshot(false),
      MARKET_CONTEXT_UNIVERSE,
    );
  } catch {
    // Market Context enhances the draft but must not block otherwise sufficient research context.
    return unavailablePremarketAiMarketContext(MARKET_CONTEXT_UNIVERSE);
  }
}

async function listActiveWatchlist(context: ContextAuth): Promise<PremarketAiWatchlistContextItem[]> {
  const { data, error } = await context.supabase
    .from("watchlist_items")
    .select(WATCHLIST_COLUMNS)
    .eq("user_id", context.userId)
    .eq("active", true)
    .order("priority", { ascending: true })
    .order("sort_order", { ascending: true })
    .order("ticker", { ascending: true });
  if (error || !Array.isArray(data)) throw contextError();
  return data.map((value) => {
    if (
      !isRecord(value) || !text(value.ticker) || typeof value.company_name !== "string" ||
      typeof value.sector !== "string" || !["A", "B", "C"].includes(String(value.priority)) ||
      (value.notes !== null && typeof value.notes !== "string")
    ) throw contextError();
    return {
      ticker: text(value.ticker)!.toUpperCase(),
      companyName: value.company_name.trim(),
      sector: value.sector as PremarketAiWatchlistContextItem["sector"],
      priority: value.priority as PremarketAiWatchlistContextItem["priority"],
      notes: value.notes?.trim() ?? "",
    };
  });
}

function mapPlanItem(value: unknown): PremarketAiExistingPlanItem {
  if (
    !isRecord(value) || !text(value.ticker) ||
    typeof value.classification !== "string" || !["actionable", "watch", "event_risk", "ignore"].includes(value.classification) ||
    typeof value.direction !== "string" || !["bullish", "bearish", "mixed", "neutral", "unclear"].includes(value.direction) ||
    !score(value.importance_score) ||
    ![value.catalyst_summary, value.what_changed, value.bull_case, value.bear_case].every((item) => item === null || typeof item === "string") ||
    ![value.trigger_conditions, value.invalidation_conditions, value.do_not_trade_conditions].every((item) => item === null || stringArray(item))
  ) throw contextError();
  return {
    ticker: text(value.ticker)!.toUpperCase(),
    classification: value.classification as PremarketAiExistingPlanItem["classification"],
    direction: value.direction as PremarketAiExistingPlanItem["direction"],
    importanceScore: value.importance_score,
    catalystSummary: text(value.catalyst_summary) ?? "",
    whatChanged: text(value.what_changed) ?? "",
    bullCase: text(value.bull_case) ?? "",
    bearCase: text(value.bear_case) ?? "",
    triggerConditions: stringArray(value.trigger_conditions) ? value.trigger_conditions : [],
    invalidationConditions: stringArray(value.invalidation_conditions) ? value.invalidation_conditions : [],
    doNotTradeConditions: stringArray(value.do_not_trade_conditions) ? value.do_not_trade_conditions : [],
  };
}

async function getExistingPlan(context: ContextAuth, planDate: string): Promise<PremarketAiExistingPlan | null> {
  const { data, error } = await context.supabase
    .from("premarket_plans")
    .select(PLAN_COLUMNS)
    .eq("user_id", context.userId)
    .eq("plan_date", planDate)
    .maybeSingle();
  if (error) throw contextError();
  if (!data) return null;
  if (
    !isRecord(data) || typeof data.id !== "string" ||
    typeof data.status !== "string" || !["draft", "generated", "frozen"].includes(data.status) ||
    ![data.market_regime, data.market_summary].every((item) => item === null || typeof item === "string") ||
    ![data.focus_themes, data.key_risks].every((item) => item === null || stringArray(item))
  ) throw contextError();
  const { data: items, error: itemError } = await context.supabase
    .from("premarket_plan_items")
    .select(PLAN_ITEM_COLUMNS)
    .eq("plan_id", data.id)
    .order("importance_score", { ascending: false })
    .order("ticker", { ascending: true });
  if (itemError || !Array.isArray(items)) throw contextError();
  return {
    status: data.status as PremarketAiExistingPlan["status"],
    marketRegime: text(data.market_regime) ?? "",
    marketSummary: text(data.market_summary) ?? "",
    focusThemes: stringArray(data.focus_themes) ? data.focus_themes : [],
    keyRisks: stringArray(data.key_risks) ? data.key_risks : [],
    items: items.map(mapPlanItem),
  };
}

export function getPremarketAiContextCutoff(planDate: string, now = new Date()): Date {
  const scheduledCutoff = new Date(getPacificDateTimeUtc(planDate, 9, 30));
  return getPacificDate(now) === planDate && now < scheduledCutoff ? now : scheduledCutoff;
}

async function listResearch(context: ContextAuth, activeTickers: string[], cutoff: Date): Promise<PremarketAiResearchContextItem[]> {
  const start = new Date(cutoff.getTime() - 72 * 60 * 60 * 1000).toISOString();
  const { data, error } = await context.supabase
    .from("research_items")
    .select(RESEARCH_COLUMNS)
    .eq("user_id", context.userId)
    .gte("created_at", start)
    .lte("created_at", cutoff.toISOString())
    .order("created_at", { ascending: false })
    .limit(200);
  if (error || !Array.isArray(data)) throw contextError();
  const mapped = data.map((value): PremarketAiResearchContextItem => {
    if (
      !isRecord(value) || typeof value.id !== "string" || !text(value.title) || !text(value.content) ||
      typeof value.item_type !== "string" || !["user_observation", "user_hypothesis", "reported_claim", "question_for_ai"].includes(value.item_type) ||
      !stringArray(value.tickers) || typeof value.sector !== "string" ||
      typeof value.direction !== "string" || !["bullish", "bearish", "mixed", "neutral", "unclear"].includes(value.direction) ||
      !Number.isInteger(value.confidence) || Number(value.confidence) < 1 || Number(value.confidence) > 5 ||
      (value.source_name !== null && typeof value.source_name !== "string") ||
      (value.ai_question !== null && typeof value.ai_question !== "string") ||
      typeof value.status !== "string" || !["unreviewed", "reviewed"].includes(value.status) || !dateString(value.created_at)
    ) throw contextError();
    return {
      id: value.id,
      title: text(value.title)!, content: text(value.content)!,
      itemType: value.item_type as PremarketAiResearchContextItem["itemType"],
      tickers: normalizeTickers(value.tickers),
      sector: value.sector as PremarketAiResearchContextItem["sector"],
      direction: value.direction as PremarketAiResearchContextItem["direction"],
      confidence: value.confidence as PremarketAiResearchContextItem["confidence"],
      sourceName: text(value.source_name) ?? "", aiQuestion: text(value.ai_question) ?? "",
      status: value.status as PremarketAiResearchContextItem["status"], createdAt: value.created_at,
    };
  });
  return selectPremarketAiResearchItems({ items: mapped, activeTickers, limit: PREMARKET_AI_MAX_RESEARCH_ITEMS });
}

async function listNewsRows(context: ContextAuth, cutoff: Date): Promise<NewsRow[]> {
  const start = new Date(cutoff.getTime() - 36 * 60 * 60 * 1000).toISOString();
  const rows: NewsRow[] = [];
  for (let from = 0; ; from += QUERY_PAGE_SIZE) {
    const { data, error } = await context.supabase.from("news_items").select(NEWS_COLUMNS)
      .eq("user_id", context.userId).gte("published_at", start).lte("published_at", cutoff.toISOString())
      .order("published_at", { ascending: false }).order("id", { ascending: true })
      .range(from, from + QUERY_PAGE_SIZE - 1);
    if (error || !Array.isArray(data)) throw contextError();
    for (const value of data) {
      if (!isRecord(value) || typeof value.id !== "string" || !text(value.title) || !dateString(value.published_at) || typeof value.source_name !== "string" || !stringArray(value.tickers)) throw contextError();
      rows.push({ id: value.id, title: text(value.title)!, publishedAt: value.published_at, sourceName: value.source_name.trim(), tickers: normalizeTickers(value.tickers) });
    }
    if (data.length < QUERY_PAGE_SIZE) break;
  }
  return rows;
}

async function listNewsAnalyses(context: ContextAuth, newsRows: NewsRow[], locale: PremarketAiLocale, activeTickers: string[]): Promise<PremarketAiNewsContextItem[]> {
  const byId = new Map(newsRows.map((item) => [item.id, item]));
  const ids = [...byId.keys()];
  const mapped: PremarketAiNewsContextItem[] = [];
  for (let from = 0; from < ids.length; from += ID_CHUNK_SIZE) {
    const { data, error } = await context.supabase.from("ai_news_analyses").select(ANALYSIS_COLUMNS)
      .eq("user_id", context.userId).eq("status", "succeeded").eq("model", getNewsAnalysisModel())
      .eq("prompt_version", NEWS_ANALYSIS_PROMPT_VERSION).eq("analysis_locale", locale)
      .in("news_item_id", ids.slice(from, from + ID_CHUNK_SIZE));
    if (error || !Array.isArray(data)) throw contextError();
    for (const value of data) {
      if (!isRecord(value) || typeof value.news_item_id !== "string") throw contextError();
      const news = byId.get(value.news_item_id);
      if (!news) continue;
      if (
        typeof value.id !== "string" || !text(value.event_type) || !text(value.summary) || !text(value.what_changed) || !text(value.trading_relevance) ||
        typeof value.direction !== "string" || !["bullish", "bearish", "mixed", "neutral", "unclear"].includes(value.direction) ||
        !score(value.importance_score) || !score(value.confidence_score) || !text(value.time_horizon) ||
        typeof value.novelty !== "string" || !["new_development", "follow_up", "repeated_background", "unclear"].includes(value.novelty) ||
        typeof value.expected_volatility !== "string" || !["low", "medium", "high", "unclear"].includes(value.expected_volatility) ||
        !stringArray(value.affected_tickers) || typeof value.needs_review !== "boolean"
      ) continue;
      mapped.push({
        analysisId: value.id, newsItemId: news.id, originalTitle: news.title, publishedAt: news.publishedAt, sourceName: news.sourceName,
        eventType: text(value.event_type)!, summary: text(value.summary)!, whatChanged: text(value.what_changed)!, tradingRelevance: text(value.trading_relevance)!,
        direction: value.direction as PremarketAiNewsContextItem["direction"], importanceScore: value.importance_score, confidenceScore: value.confidence_score,
        timeHorizon: text(value.time_horizon)!, novelty: value.novelty as PremarketAiNewsContextItem["novelty"],
        expectedVolatility: value.expected_volatility as PremarketAiNewsContextItem["expectedVolatility"],
        affectedTickers: normalizeTickers(value.affected_tickers), needsReview: value.needs_review,
      });
    }
  }
  return selectPremarketAiNewsItems({ items: mapped, activeTickers, limit: PREMARKET_AI_MAX_NEWS_ITEMS, backgroundLimit: PREMARKET_AI_BACKGROUND_NEWS_LIMIT });
}

export async function loadPremarketAiContext(input: { planDate: string; locale: PremarketAiLocale; now?: Date }): Promise<PremarketAiContext> {
  const auth = await authenticatedContext();
  const [watchlist, existingPlan, marketContext] = await Promise.all([
    listActiveWatchlist(auth),
    getExistingPlan(auth, input.planDate),
    loadMarketContext(),
  ]);
  const activeTickers = watchlist.map((item) => item.ticker);
  const cutoff = getPremarketAiContextCutoff(input.planDate, input.now);
  const [researchItems, newsRows] = await Promise.all([listResearch(auth, activeTickers, cutoff), listNewsRows(auth, cutoff)]);
  const newsAnalyses = await listNewsAnalyses(auth, newsRows, input.locale, activeTickers);
  return { planDate: input.planDate, locale: input.locale, watchlist, existingPlan, researchItems, newsAnalyses, marketContext };
}

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { AiNewsAnalysisError } from "@/lib/ai-news-analysis/errors";
import type { TickerCompanyName } from "@/lib/ai-news-analysis/grounding";
import type { AiNewsPromptInput } from "@/lib/ai-news-analysis/prompt";
import { normalizeTickerSymbols } from "@/lib/ai-news-analysis/validator";
import { createClient } from "@/lib/supabase/server";
import type {
  AiNewsAnalysis,
  AiNewsAnalysisLocale,
  AiNewsAnalysisOutput,
  AiNewsAnalysisRun,
  AiNewsAnalysisRunStatus,
} from "@/types/ai-news-analysis";

const NEWS_ITEM_COLUMNS =
  "id,user_id,title,summary,source_name,url,published_at,tickers,raw_metadata";
const ANALYSIS_COLUMNS =
  "id,user_id,news_item_id,analysis_run_id,status,model,prompt_version,analysis_locale,event_type,summary,what_changed,trading_relevance,direction,importance_score,confidence_score,time_horizon,novelty,expected_volatility,affected_tickers,facts,inferences,risks,needs_review,input_hash,input_tokens,output_tokens,error_message,analyzed_at,created_at,updated_at";
const ANALYSIS_RUN_COLUMNS =
  "id,user_id,status,model,prompt_version,requested_count,succeeded_count,skipped_count,failed_count,input_tokens,output_tokens,error_message,started_at,completed_at,created_at,updated_at";

export type AiNewsAnalysisContext = { supabase: SupabaseClient; userId: string };

export type OwnedNewsItem = AiNewsPromptInput & { id: string };

type AnalysisIdentity = {
  newsItemId: string;
  model: string;
  promptVersion: string;
  analysisLocale: AiNewsAnalysisLocale;
};

type AnalysisWriteBase = AnalysisIdentity & {
  analysisRunId: string;
  inputHash: string;
  inputTokens: number;
  outputTokens: number;
  analyzedAt: string;
};

function persistenceError(): AiNewsAnalysisError {
  return new AiNewsAnalysisError("AI_ANALYSIS_PERSISTENCE_FAILED");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function stringArray(value: unknown): string[] | null {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
    ? value
    : null;
}

function nullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function nullableNumber(value: unknown): value is number | null {
  return value === null || typeof value === "number";
}

function mapAnalysisRow(value: unknown): AiNewsAnalysis | null {
  if (!isRecord(value)) return null;
  const facts = stringArray(value.facts);
  const inferences = stringArray(value.inferences);
  const risks = stringArray(value.risks);
  const affectedTickers = stringArray(value.affected_tickers);
  if (
    typeof value.id !== "string" ||
    typeof value.user_id !== "string" ||
    typeof value.news_item_id !== "string" ||
    !nullableString(value.analysis_run_id) ||
    (value.status !== "succeeded" && value.status !== "failed") ||
    typeof value.model !== "string" ||
    typeof value.prompt_version !== "string" ||
    (value.analysis_locale !== "en-US" && value.analysis_locale !== "zh-CN") ||
    !nullableString(value.event_type) ||
    !nullableString(value.summary) ||
    !nullableString(value.what_changed) ||
    !nullableString(value.trading_relevance) ||
    (value.direction !== null &&
      !["bullish", "bearish", "mixed", "neutral", "unclear"].includes(
        String(value.direction),
      )) ||
    !nullableNumber(value.importance_score) ||
    !nullableNumber(value.confidence_score) ||
    (value.time_horizon !== null &&
      ![
        "intraday",
        "one_to_three_days",
        "one_to_two_weeks",
        "longer_term",
        "unclear",
      ].includes(String(value.time_horizon))) ||
    (value.novelty !== null &&
      !["new_development", "follow_up", "repeated_background", "unclear"].includes(
        String(value.novelty),
      )) ||
    (value.expected_volatility !== null &&
      !["low", "medium", "high", "unclear"].includes(String(value.expected_volatility))) ||
    !affectedTickers ||
    !facts ||
    !inferences ||
    !risks ||
    typeof value.needs_review !== "boolean" ||
    typeof value.input_hash !== "string" ||
    typeof value.input_tokens !== "number" ||
    typeof value.output_tokens !== "number" ||
    !nullableString(value.error_message) ||
    !isDateString(value.analyzed_at) ||
    !isDateString(value.created_at) ||
    !isDateString(value.updated_at)
  ) return null;

  return value as unknown as AiNewsAnalysis;
}

function mapAnalysisRunRow(value: unknown): AiNewsAnalysisRun | null {
  if (!isRecord(value)) return null;
  if (
    typeof value.id !== "string" ||
    typeof value.user_id !== "string" ||
    !["running", "succeeded", "partially_succeeded", "failed"].includes(
      String(value.status),
    ) ||
    typeof value.model !== "string" ||
    typeof value.prompt_version !== "string" ||
    typeof value.requested_count !== "number" ||
    typeof value.succeeded_count !== "number" ||
    typeof value.skipped_count !== "number" ||
    typeof value.failed_count !== "number" ||
    typeof value.input_tokens !== "number" ||
    typeof value.output_tokens !== "number" ||
    !nullableString(value.error_message) ||
    !isDateString(value.started_at) ||
    (value.completed_at !== null && !isDateString(value.completed_at)) ||
    !isDateString(value.created_at) ||
    !isDateString(value.updated_at)
  ) return null;

  return value as unknown as AiNewsAnalysisRun;
}

function truncate(value: string, length: number): string {
  return value.trim().slice(0, length);
}

export async function getAiNewsAnalysisContext(): Promise<AiNewsAnalysisContext> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new AiNewsAnalysisError("UNAUTHORIZED");
  return { supabase, userId: data.user.id };
}

export async function getOwnedNewsItem(
  context: AiNewsAnalysisContext,
  newsItemId: string,
): Promise<OwnedNewsItem> {
  const { data, error } = await context.supabase
    .from("news_items")
    .select(NEWS_ITEM_COLUMNS)
    .eq("id", newsItemId)
    .eq("user_id", context.userId)
    .maybeSingle();
  if (error) throw persistenceError();
  if (!data) throw new AiNewsAnalysisError("NEWS_ITEM_NOT_FOUND");
  if (
    !isRecord(data) ||
    typeof data.id !== "string" ||
    data.user_id !== context.userId ||
    typeof data.title !== "string" ||
    (data.summary !== null && typeof data.summary !== "string") ||
    typeof data.source_name !== "string" ||
    typeof data.url !== "string" ||
    !isDateString(data.published_at) ||
    !stringArray(data.tickers)
  ) throw persistenceError();

  const category = isRecord(data.raw_metadata) && typeof data.raw_metadata.category === "string"
    ? truncate(data.raw_metadata.category, 200) || null
    : null;

  return {
    id: data.id,
    title: truncate(data.title, 500),
    summary: truncate(data.summary ?? "", 6_000),
    sourceName: truncate(data.source_name, 200),
    sourceUrl: truncate(data.url, 2_000),
    publishedAt: data.published_at,
    tickers: normalizeTickerSymbols(data.tickers),
    category,
  };
}

export async function listTickerCompanyNames(
  context: AiNewsAnalysisContext,
  candidateTickers: readonly string[],
): Promise<TickerCompanyName[]> {
  const tickers = normalizeTickerSymbols(candidateTickers);
  if (tickers.length === 0) return [];

  const { data, error } = await context.supabase
    .from("watchlist_items")
    .select("ticker,company_name")
    .eq("user_id", context.userId)
    .in("ticker", tickers);
  if (error || !Array.isArray(data)) throw persistenceError();

  const companyNames = new Map<string, string>();
  for (const row of data) {
    if (
      !isRecord(row) ||
      typeof row.ticker !== "string" ||
      typeof row.company_name !== "string"
    ) throw persistenceError();
    const ticker = row.ticker.trim().toUpperCase();
    if (tickers.includes(ticker) && !companyNames.has(ticker)) {
      companyNames.set(ticker, row.company_name.trim());
    }
  }

  return tickers.flatMap((ticker) => {
    const companyName = companyNames.get(ticker);
    return companyName === undefined ? [] : [{ ticker, companyName }];
  });
}

export async function findCachedAnalysis(
  context: AiNewsAnalysisContext,
  identity: AnalysisIdentity,
): Promise<AiNewsAnalysis | null> {
  const { data, error } = await context.supabase
    .from("ai_news_analyses")
    .select(ANALYSIS_COLUMNS)
    .eq("user_id", context.userId)
    .eq("news_item_id", identity.newsItemId)
    .eq("model", identity.model)
    .eq("prompt_version", identity.promptVersion)
    .eq("analysis_locale", identity.analysisLocale)
    .maybeSingle();
  if (error) throw persistenceError();
  if (!data) return null;
  const mapped = mapAnalysisRow(data);
  if (!mapped) throw persistenceError();
  return mapped;
}

export async function createAnalysisRun(
  context: AiNewsAnalysisContext,
  input: {
    model: string;
    promptVersion: string;
    requestedCount: number;
    startedAt: string;
  },
): Promise<AiNewsAnalysisRun> {
  const { data, error } = await context.supabase
    .from("ai_news_analysis_runs")
    .insert({
      user_id: context.userId,
      status: "running",
      model: input.model,
      prompt_version: input.promptVersion,
      requested_count: input.requestedCount,
      started_at: input.startedAt,
    })
    .select(ANALYSIS_RUN_COLUMNS)
    .single();
  if (error) throw persistenceError();
  const mapped = mapAnalysisRunRow(data);
  if (!mapped) throw persistenceError();
  return mapped;
}

export async function completeAnalysisRun(
  context: AiNewsAnalysisContext,
  runId: string,
  input: {
    status: Exclude<AiNewsAnalysisRunStatus, "running">;
    succeededCount: number;
    skippedCount: number;
    failedCount: number;
    inputTokens: number;
    outputTokens: number;
    errorCode: string | null;
    completedAt: string;
  },
): Promise<AiNewsAnalysisRun> {
  const { data, error } = await context.supabase
    .from("ai_news_analysis_runs")
    .update({
      status: input.status,
      succeeded_count: input.succeededCount,
      skipped_count: input.skippedCount,
      failed_count: input.failedCount,
      input_tokens: input.inputTokens,
      output_tokens: input.outputTokens,
      error_message: input.errorCode,
      completed_at: input.completedAt,
    })
    .eq("id", runId)
    .eq("user_id", context.userId)
    .select(ANALYSIS_RUN_COLUMNS)
    .single();
  if (error) throw persistenceError();
  const mapped = mapAnalysisRunRow(data);
  if (!mapped) throw persistenceError();
  return mapped;
}

export async function upsertSucceededAnalysis(
  context: AiNewsAnalysisContext,
  input: AnalysisWriteBase & { output: AiNewsAnalysisOutput },
): Promise<AiNewsAnalysis> {
  const { data, error } = await context.supabase
    .from("ai_news_analyses")
    .upsert(
      {
        user_id: context.userId,
        news_item_id: input.newsItemId,
        analysis_run_id: input.analysisRunId,
        status: "succeeded",
        model: input.model,
        prompt_version: input.promptVersion,
        analysis_locale: input.analysisLocale,
        ...input.output,
        input_hash: input.inputHash,
        input_tokens: input.inputTokens,
        output_tokens: input.outputTokens,
        error_message: null,
        analyzed_at: input.analyzedAt,
      },
      { onConflict: "user_id,news_item_id,model,prompt_version,analysis_locale" },
    )
    .select(ANALYSIS_COLUMNS)
    .single();
  if (error) throw persistenceError();
  const mapped = mapAnalysisRow(data);
  if (!mapped) throw persistenceError();
  return mapped;
}

export async function upsertFailedAnalysis(
  context: AiNewsAnalysisContext,
  input: AnalysisWriteBase & { errorCode: string },
): Promise<void> {
  const { error } = await context.supabase.from("ai_news_analyses").upsert(
    {
      user_id: context.userId,
      news_item_id: input.newsItemId,
      analysis_run_id: input.analysisRunId,
      status: "failed",
      model: input.model,
      prompt_version: input.promptVersion,
      analysis_locale: input.analysisLocale,
      event_type: null,
      summary: null,
      what_changed: null,
      trading_relevance: null,
      direction: null,
      importance_score: null,
      confidence_score: null,
      time_horizon: null,
      novelty: null,
      expected_volatility: null,
      affected_tickers: [],
      facts: [],
      inferences: [],
      risks: [],
      needs_review: true,
      input_hash: input.inputHash,
      input_tokens: input.inputTokens,
      output_tokens: input.outputTokens,
      error_message: input.errorCode,
      analyzed_at: input.analyzedAt,
    },
    { onConflict: "user_id,news_item_id,model,prompt_version,analysis_locale" },
  );
  if (error) throw persistenceError();
}

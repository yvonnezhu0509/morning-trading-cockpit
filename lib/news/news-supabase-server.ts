import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { isQueryNetworkError, type AppErrorCode } from "@/lib/app-errors";
import { createClient } from "@/lib/supabase/server";
import type { NewsScanStatus, NormalizedNewsItem } from "@/types/news";
const INSERTED_NEWS_COLUMNS = "id,content_hash,external_id";
const QUERY_CHUNK_SIZE = 100;
const INSERT_CHUNK_SIZE = 100;

type NewsServerContext = { supabase: SupabaseClient; userId: string };
type ExistingNewsRecord = {
  id: string;
  content_hash: string;
  external_id: string;
};

export class NewsServerError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "NewsServerError";
  }
}

function throwQueryError(
  error: { code?: unknown; message?: unknown; details?: unknown; hint?: unknown } | null,
  fallback: AppErrorCode,
): never {
  if (String(error?.code ?? "").trim() === "42501") {
    throw new NewsServerError("AUTH_REQUIRED");
  }
  if (isQueryNetworkError(error)) {
    throw new NewsServerError("NETWORK_ERROR");
  }
  throw new NewsServerError(fallback);
}

function chunks<T>(values: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

export async function getNewsServerContext(): Promise<NewsServerContext> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) throwQueryError(error, "AUTH_REQUIRED");
  if (!data.user) throw new NewsServerError("AUTH_REQUIRED");
  return { supabase, userId: data.user.id };
}

export async function listActiveWatchlistTickers(
  context: NewsServerContext,
): Promise<string[]> {
  const { data, error } = await context.supabase
    .from("watchlist_items")
    .select("ticker")
    .eq("user_id", context.userId)
    .eq("active", true)
    .order("ticker", { ascending: true });
  if (error) throwQueryError(error, "DATABASE_ERROR");
  if (!Array.isArray(data)) throw new NewsServerError("DATABASE_ERROR");
  return [...new Set(
    data
      .map((row) => (typeof row.ticker === "string" ? row.ticker.trim().toUpperCase() : ""))
      .filter(Boolean),
  )];
}

export async function createNewsScanRun(
  context: NewsServerContext,
  tickers: string[],
  startedAt: string,
): Promise<string> {
  const { data, error } = await context.supabase
    .from("news_scan_runs")
    .insert({
      user_id: context.userId,
      provider: "finnhub",
      trigger_type: "manual",
      status: "running",
      requested_tickers: tickers,
      started_at: startedAt,
      fetched_count: 0,
      inserted_count: 0,
      duplicate_count: 0,
    })
    .select("id")
    .single();
  if (error) throwQueryError(error, "DATABASE_ERROR");
  if (!data || typeof data.id !== "string") throw new NewsServerError("DATABASE_ERROR");
  return data.id;
}

export async function updateNewsScanRun(
  context: NewsServerContext,
  scanRunId: string,
  input: {
    status: Exclude<NewsScanStatus, "running">;
    fetchedCount: number;
    insertedCount: number;
    duplicateCount: number;
    completedAt: string;
    errorCode: AppErrorCode | null;
    errorMessage: string | null;
  },
): Promise<void> {
  const { data, error } = await context.supabase
    .from("news_scan_runs")
    .update({
      status: input.status,
      fetched_count: input.fetchedCount,
      inserted_count: input.insertedCount,
      duplicate_count: input.duplicateCount,
      completed_at: input.completedAt,
      error_code: input.errorCode,
      error_message: input.errorMessage,
      updated_at: input.completedAt,
    })
    .eq("id", scanRunId)
    .eq("user_id", context.userId)
    .select("id");
  if (error) throwQueryError(error, "DATABASE_ERROR");
  if (!Array.isArray(data) || data.length !== 1) throw new NewsServerError("DATABASE_ERROR");
}

export async function findExistingNewsRecords(
  context: NewsServerContext,
  items: NormalizedNewsItem[],
): Promise<ExistingNewsRecord[]> {
  const records = new Map<string, ExistingNewsRecord>();
  const hashes = [...new Set(items.map((item) => item.contentHash))];
  const externalIds = [...new Set(items.map((item) => item.externalId))];

  for (const hashChunk of chunks(hashes, QUERY_CHUNK_SIZE)) {
    const { data, error } = await context.supabase
      .from("news_items")
      .select("id,content_hash,external_id")
      .eq("user_id", context.userId)
      .in("content_hash", hashChunk);
    if (error) throwQueryError(error, "DATABASE_ERROR");
    if (!Array.isArray(data)) throw new NewsServerError("DATABASE_ERROR");
    data.forEach((row) => {
      if (typeof row.id === "string" && typeof row.content_hash === "string" && typeof row.external_id === "string") {
        records.set(row.id, row as ExistingNewsRecord);
      }
    });
  }

  for (const idChunk of chunks(externalIds, QUERY_CHUNK_SIZE)) {
    const { data, error } = await context.supabase
      .from("news_items")
      .select("id,content_hash,external_id")
      .eq("user_id", context.userId)
      .eq("provider", "finnhub")
      .in("external_id", idChunk);
    if (error) throwQueryError(error, "DATABASE_ERROR");
    if (!Array.isArray(data)) throw new NewsServerError("DATABASE_ERROR");
    data.forEach((row) => {
      if (typeof row.id === "string" && typeof row.content_hash === "string" && typeof row.external_id === "string") {
        records.set(row.id, row as ExistingNewsRecord);
      }
    });
  }

  return [...records.values()];
}

export async function insertNewsItems(
  context: NewsServerContext,
  scanRunId: string,
  items: NormalizedNewsItem[],
): Promise<number> {
  let insertedCount = 0;
  for (const itemChunk of chunks(items, INSERT_CHUNK_SIZE)) {
    const payload = itemChunk.map((item) => ({
      user_id: context.userId,
      scan_run_id: scanRunId,
      provider: item.provider,
      external_id: item.externalId,
      source_name: item.sourceName,
      source_type: item.sourceType,
      title: item.title,
      summary: item.summary,
      url: item.url,
      published_at: item.publishedAt,
      tickers: item.tickers,
      content_hash: item.contentHash,
      raw_metadata: item.rawMetadata,
    }));
    const { data, error } = await context.supabase
      .from("news_items")
      .upsert(payload, {
        onConflict: "user_id,content_hash",
        ignoreDuplicates: true,
      })
      .select(INSERTED_NEWS_COLUMNS);
    if (error) throwQueryError(error, "DATABASE_ERROR");
    if (!Array.isArray(data)) throw new NewsServerError("DATABASE_ERROR");
    insertedCount += data.length;
  }
  return insertedCount;
}

export type { NewsServerContext };

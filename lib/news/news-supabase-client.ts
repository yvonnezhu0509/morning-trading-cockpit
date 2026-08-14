import { isQueryNetworkError, type AppErrorCode } from "@/lib/app-errors";
import { isSafeNewsUrl } from "@/lib/news/news-normalization";
import { RECENT_NEWS_ORDER } from "@/lib/news/news-list-view";
import { getPacificDateUtcRange, getRecentNewsCutoff } from "@/lib/pacific-date";
import { createClient } from "@/lib/supabase/client";
import {
  NEWS_PAGE_SIZES,
  NEWS_SCAN_STATUSES,
  type NewsItem,
  type NewsPageQuery,
  type NewsPageResult,
  type NewsScanRun,
} from "@/types/news";

const NEWS_ITEM_COLUMNS =
  "id,scan_run_id,provider,external_id,source_name,source_type,title,summary,url,published_at,tickers,content_hash,raw_metadata,created_at";
const SCAN_RUN_COLUMNS =
  "id,provider,trigger_type,status,requested_tickers,started_at,completed_at,fetched_count,inserted_count,duplicate_count,error_code,error_message,created_at,updated_at";
const statuses = new Set<string>(NEWS_SCAN_STATUSES);

export class NewsClientError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "NewsClientError";
  }
}

async function authenticatedClient() {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) {
    throw new NewsClientError(isQueryNetworkError(error) ? "NETWORK_ERROR" : "AUTH_REQUIRED");
  }
  if (!data.user) throw new NewsClientError("AUTH_REQUIRED");
  return { supabase, userId: data.user.id };
}

function isDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function mapNewsItem(value: unknown): NewsItem | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string" ||
    typeof row.scan_run_id !== "string" ||
    row.provider !== "finnhub" ||
    typeof row.external_id !== "string" ||
    typeof row.source_name !== "string" ||
    row.source_type !== "news" ||
    typeof row.title !== "string" ||
    !row.title.trim() ||
    (row.summary !== null && typeof row.summary !== "string") ||
    !isSafeNewsUrl(row.url) ||
    !isDate(row.published_at) ||
    !Array.isArray(row.tickers) ||
    !row.tickers.every((ticker) => typeof ticker === "string") ||
    typeof row.content_hash !== "string" ||
    !isDate(row.created_at)
  ) return null;

  const metadata = row.raw_metadata && typeof row.raw_metadata === "object"
    ? row.raw_metadata as NewsItem["rawMetadata"]
    : { category: null, image: null, related: null, requestedTicker: "" };

  return {
    id: row.id,
    scanRunId: row.scan_run_id,
    provider: "finnhub",
    externalId: row.external_id,
    sourceName: row.source_name,
    sourceType: "news",
    title: row.title,
    summary: row.summary ?? null,
    url: row.url,
    publishedAt: row.published_at,
    tickers: row.tickers.map((ticker) => ticker.trim().toUpperCase()).filter(Boolean),
    contentHash: row.content_hash,
    rawMetadata: metadata,
    createdAt: row.created_at,
  };
}

function mapScanRun(value: unknown): NewsScanRun | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string" ||
    row.provider !== "finnhub" ||
    row.trigger_type !== "manual" ||
    typeof row.status !== "string" ||
    !statuses.has(row.status) ||
    !Array.isArray(row.requested_tickers) ||
    !row.requested_tickers.every((ticker) => typeof ticker === "string") ||
    !isDate(row.started_at) ||
    (row.completed_at !== null && !isDate(row.completed_at)) ||
    typeof row.fetched_count !== "number" ||
    typeof row.inserted_count !== "number" ||
    typeof row.duplicate_count !== "number" ||
    (row.error_code !== null && typeof row.error_code !== "string") ||
    (row.error_message !== null && typeof row.error_message !== "string") ||
    !isDate(row.created_at) ||
    !isDate(row.updated_at)
  ) return null;

  return {
    id: row.id,
    provider: "finnhub",
    triggerType: "manual",
    status: row.status as NewsScanRun["status"],
    requestedTickers: row.requested_tickers,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    fetchedCount: row.fetched_count,
    insertedCount: row.inserted_count,
    duplicateCount: row.duplicate_count,
    errorCode: row.error_code,
    errorMessage: row.error_message,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listRecentNewsItems(query: NewsPageQuery): Promise<NewsPageResult> {
  if (
    !Number.isInteger(query.page) ||
    query.page < 1 ||
    !NEWS_PAGE_SIZES.includes(query.pageSize)
  ) {
    throw new NewsClientError("NEWS_PAGINATION_FAILED");
  }

  const { supabase, userId } = await authenticatedClient();
  const tickerFilter = query.tickerFilter.trim().toUpperCase();
  const sourceFilter = query.sourceFilter.trim();
  const from = (query.page - 1) * query.pageSize;
  const to = from + query.pageSize - 1;
  let databaseQuery = supabase
    .from("news_items")
    .select(NEWS_ITEM_COLUMNS, { count: "exact" })
    .eq("user_id", userId)
    .gte("published_at", getRecentNewsCutoff());

  if (tickerFilter) {
    databaseQuery = databaseQuery.contains("tickers", [tickerFilter]);
  }
  if (sourceFilter) {
    databaseQuery = databaseQuery.ilike("source_name", `%${sourceFilter}%`);
  }
  if (query.onlyCurrentPacificDate) {
    const { start, endExclusive } = getPacificDateUtcRange(query.pacificDate);
    databaseQuery = databaseQuery
      .gte("published_at", start)
      .lt("published_at", endExclusive);
  }

  const { data, error, count } = await databaseQuery
    .order(RECENT_NEWS_ORDER.primary, {
      ascending: RECENT_NEWS_ORDER.ascending,
    })
    .order(RECENT_NEWS_ORDER.secondary, {
      ascending: RECENT_NEWS_ORDER.ascending,
    })
    .range(from, to);
  if (error) {
    throw new NewsClientError(
      isQueryNetworkError(error) ? "NETWORK_ERROR" : "NEWS_PAGINATION_FAILED",
    );
  }
  if (!Array.isArray(data) || typeof count !== "number") {
    throw new NewsClientError("NEWS_PAGINATION_FAILED");
  }
  const items = data.map(mapNewsItem).filter((item): item is NewsItem => item !== null);
  return {
    items,
    totalCount: count,
    page: query.page,
    pageSize: query.pageSize,
    totalPages: count === 0 ? 0 : Math.ceil(count / query.pageSize),
  };
}

export async function getLatestNewsScanRun(): Promise<NewsScanRun | null> {
  const { supabase, userId } = await authenticatedClient();
  const { data, error } = await supabase
    .from("news_scan_runs")
    .select(SCAN_RUN_COLUMNS)
    .eq("user_id", userId)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new NewsClientError(isQueryNetworkError(error) ? "NETWORK_ERROR" : "NEWS_LOAD_FAILED");
  }
  if (data === null) return null;
  const run = mapScanRun(data);
  if (!run) throw new NewsClientError("NEWS_LOAD_FAILED");
  return run;
}

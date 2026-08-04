import "server-only";

import type { AppErrorCode } from "@/lib/app-errors";
import {
  assertFinnhubConfigured,
  fetchFinnhubCompanyNews,
  NewsProviderError,
} from "@/lib/news/finnhub";
import { createNewsContentHash } from "@/lib/news/news-hash";
import {
  mapFinnhubMetadata,
  normalizeNewsTickers,
  normalizeNewsUrl,
} from "@/lib/news/news-normalization";
import {
  createNewsScanRun,
  findExistingNewsRecords,
  getNewsServerContext,
  insertNewsItems,
  listActiveWatchlistTickers,
  NewsServerError,
  updateNewsScanRun,
} from "@/lib/news/news-supabase-server";
import { getPacificNewsWindow, getRecentNewsCutoff } from "@/lib/pacific-date";
import type {
  FinnhubNewsRecord,
  NewsScanResponse,
  NormalizedNewsItem,
} from "@/types/news";

const MAX_CONCURRENT_TICKERS = 4;

type TickerResult =
  | { ticker: string; ok: true; items: NormalizedNewsItem[] }
  | { ticker: string; ok: false; code: AppErrorCode };

function normalizeItem(
  item: FinnhubNewsRecord,
  requestedTicker: string,
  cutoffTimestamp: number,
): NormalizedNewsItem | null {
  const publishedAtDate = new Date(item.datetime * 1000);
  if (publishedAtDate.getTime() < cutoffTimestamp) return null;

  const externalId = String(item.id);
  const title = item.headline.trim();
  const url = normalizeNewsUrl(item.url);
  const publishedAt = publishedAtDate.toISOString();
  const tickers = normalizeNewsTickers([requestedTicker, item.related ?? ""]);
  const normalized: Omit<NormalizedNewsItem, "contentHash"> = {
    provider: "finnhub",
    externalId,
    sourceName: item.source?.trim() || "Finnhub",
    sourceType: "news",
    title,
    summary: item.summary?.trim() || null,
    url,
    publishedAt,
    tickers: tickers.length ? tickers : [requestedTicker],
    rawMetadata: mapFinnhubMetadata(item, requestedTicker),
  };

  return {
    ...normalized,
    contentHash: createNewsContentHash(normalized),
  };
}

async function scanTickers(
  tickers: string[],
  from: string,
  to: string,
  cutoffTimestamp: number,
): Promise<TickerResult[]> {
  const results: TickerResult[] = new Array(tickers.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < tickers.length) {
      const index = nextIndex;
      nextIndex += 1;
      const ticker = tickers[index];
      try {
        const rawItems = await fetchFinnhubCompanyNews(ticker, from, to);
        const items = rawItems
          .map((item) => normalizeItem(item, ticker, cutoffTimestamp))
          .filter((item): item is NormalizedNewsItem => item !== null);
        results[index] = { ticker, ok: true, items };
      } catch (error) {
        results[index] = {
          ticker,
          ok: false,
          code: error instanceof NewsProviderError ? error.code : "NEWS_PROVIDER_UNAVAILABLE",
        };
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(MAX_CONCURRENT_TICKERS, tickers.length) }, () => worker()),
  );
  return results;
}

function deduplicateBatch(items: NormalizedNewsItem[]): NormalizedNewsItem[] {
  const byHash = new Map<string, NormalizedNewsItem>();
  const hashByExternalId = new Map<string, string>();

  for (const item of items) {
    const knownHash = hashByExternalId.get(item.externalId);
    const hash = knownHash ?? item.contentHash;
    const existing = byHash.get(hash);
    if (existing) {
      existing.tickers = normalizeNewsTickers([...existing.tickers, ...item.tickers]);
      continue;
    }
    byHash.set(hash, { ...item, tickers: [...item.tickers] });
    hashByExternalId.set(item.externalId, hash);
  }
  return [...byHash.values()];
}

function failureCode(results: Extract<TickerResult, { ok: false }>[]): AppErrorCode {
  const codes = new Set(results.map((result) => result.code));
  return codes.size === 1 ? results[0].code : "NEWS_SCAN_FAILED";
}

function safeFailureSummary(results: Extract<TickerResult, { ok: false }>[]): string {
  const names = results.slice(0, 5).map((result) => result.ticker).join(", ");
  return `${results.length} ticker request${results.length === 1 ? "" : "s"} failed${names ? ` (${names})` : ""}.`;
}

export async function runManualNewsScan(): Promise<NewsScanResponse> {
  const context = await getNewsServerContext();
  const tickers = await listActiveWatchlistTickers(context);
  if (tickers.length === 0) throw new NewsServerError("WATCHLIST_EMPTY");
  assertFinnhubConfigured();

  const startedAt = new Date().toISOString();
  const scanRunId = await createNewsScanRun(context, tickers, startedAt);
  const { from, to } = getPacificNewsWindow(new Date(startedAt));
  const cutoffTimestamp = Date.parse(getRecentNewsCutoff(new Date(startedAt)));

  try {
    const tickerResults = await scanTickers(tickers, from, to, cutoffTimestamp);
    const successful = tickerResults.filter(
      (result): result is Extract<TickerResult, { ok: true }> => result.ok,
    );
    const failed = tickerResults.filter(
      (result): result is Extract<TickerResult, { ok: false }> => !result.ok,
    );
    const fetchedItems = successful.flatMap((result) => result.items);
    const fetchedCount = fetchedItems.length;
    const uniqueItems = deduplicateBatch(fetchedItems);
    const existing = await findExistingNewsRecords(context, uniqueItems);
    const existingHashes = new Set(existing.map((item) => item.content_hash));
    const existingExternalIds = new Set(existing.map((item) => item.external_id));
    const newItems = uniqueItems.filter(
      (item) =>
        !existingHashes.has(item.contentHash) &&
        !existingExternalIds.has(item.externalId),
    );
    const insertedCount = await insertNewsItems(context, scanRunId, newItems);
    const duplicateCount = Math.max(fetchedCount - insertedCount, 0);
    const status = failed.length === 0
      ? "succeeded"
      : successful.length === 0
        ? "failed"
        : "partial";
    const code = failed.length ? failureCode(failed) : null;
    const completedAt = new Date().toISOString();

    await updateNewsScanRun(context, scanRunId, {
      status,
      fetchedCount,
      insertedCount,
      duplicateCount,
      completedAt,
      errorCode: code,
      errorMessage: failed.length ? safeFailureSummary(failed) : null,
    });

    return {
      ok: status !== "failed",
      scanRunId,
      status,
      requestedTickerCount: tickers.length,
      successfulTickerCount: successful.length,
      failedTickerCount: failed.length,
      fetchedCount,
      insertedCount,
      duplicateCount,
      completedAt,
      ...(code ? { code } : {}),
    };
  } catch (error) {
    const completedAt = new Date().toISOString();
    try {
      await updateNewsScanRun(context, scanRunId, {
        status: "failed",
        fetchedCount: 0,
        insertedCount: 0,
        duplicateCount: 0,
        completedAt,
        errorCode: "NEWS_SCAN_FAILED",
        errorMessage: "The scan could not be completed safely.",
      });
    } catch {
      // Preserve the original safe application error.
    }
    if (error instanceof NewsServerError || error instanceof NewsProviderError) throw error;
    throw new NewsServerError("NEWS_SCAN_FAILED");
  }
}

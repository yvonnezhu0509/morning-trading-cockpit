import "server-only";

import {
  MAX_WATCHLIST_QUOTE_BATCH,
  WATCHLIST_QUOTE_CONCURRENCY,
} from "@/lib/live-quotes/constants";
import {
  fetchFinnhubLiveQuote,
  isFinnhubConfigured,
} from "@/lib/live-quotes/finnhub";
import { unavailableLiveQuote } from "@/lib/live-quotes/validation";
import { isValidTicker, normalizeTicker } from "@/lib/watchlist";
import type { LiveQuote } from "@/types/live-quote";

export class WatchlistQuoteServiceError extends Error {
  constructor(
    readonly code:
      | "INVALID_WATCHLIST_QUOTE_REQUEST"
      | "LIVE_QUOTE_NOT_CONFIGURED"
      | "WATCHLIST_QUOTES_FAILED",
  ) {
    super(code);
    this.name = "WatchlistQuoteServiceError";
  }
}

export function sanitizeWatchlistQuoteTickers(value: unknown): string[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_WATCHLIST_QUOTE_BATCH) {
    throw new WatchlistQuoteServiceError("INVALID_WATCHLIST_QUOTE_REQUEST");
  }
  const tickers: string[] = [];
  const seen = new Set<string>();
  for (const candidate of value) {
    if (typeof candidate !== "string") {
      throw new WatchlistQuoteServiceError("INVALID_WATCHLIST_QUOTE_REQUEST");
    }
    const ticker = normalizeTicker(candidate);
    if (!isValidTicker(ticker)) {
      throw new WatchlistQuoteServiceError("INVALID_WATCHLIST_QUOTE_REQUEST");
    }
    if (!seen.has(ticker)) {
      seen.add(ticker);
      tickers.push(ticker);
    }
  }
  return tickers;
}

async function mapWithConcurrency<T, R>(
  values: readonly T[],
  concurrency: number,
  worker: (value: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(values.length);
  let nextIndex = 0;
  async function runWorker() {
    while (nextIndex < values.length) {
      const index = nextIndex++;
      results[index] = await worker(values[index]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, values.length) }, runWorker),
  );
  return results;
}

async function safelyFetchQuote(ticker: string): Promise<LiveQuote> {
  try {
    return await fetchFinnhubLiveQuote(ticker, false);
  } catch {
    return unavailableLiveQuote(ticker, "provider_error");
  }
}

export async function getWatchlistQuotes(tickersInput: unknown): Promise<{
  quotes: Record<string, LiveQuote>;
  unavailable: string[];
}> {
  const tickers = sanitizeWatchlistQuoteTickers(tickersInput);
  if (!isFinnhubConfigured()) {
    throw new WatchlistQuoteServiceError("LIVE_QUOTE_NOT_CONFIGURED");
  }
  try {
    const results = await mapWithConcurrency(
      tickers,
      WATCHLIST_QUOTE_CONCURRENCY,
      safelyFetchQuote,
    );
    const quotes = Object.fromEntries(results.map((quote) => [quote.symbol, quote]));
    const unavailable = results
      .filter((quote) => quote.status !== "available")
      .map((quote) => quote.symbol);
    return { quotes, unavailable };
  } catch {
    throw new WatchlistQuoteServiceError("WATCHLIST_QUOTES_FAILED");
  }
}

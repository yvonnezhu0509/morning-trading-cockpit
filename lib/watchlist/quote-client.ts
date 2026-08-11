import { parseLiveQuote } from "@/lib/live-quotes/client-validation";
import type { LiveQuote } from "@/types/live-quote";

export class WatchlistQuoteClientError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "WatchlistQuoteClientError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export async function requestWatchlistQuotes(input: {
  tickers: string[];
  signal: AbortSignal;
}): Promise<{ quotes: Record<string, LiveQuote>; unavailable: string[] }> {
  try {
    const response = await fetch("/api/watchlist/quotes", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tickers: input.tickers }),
      signal: input.signal,
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const code = isRecord(payload) && typeof payload.code === "string"
        ? payload.code
        : "WATCHLIST_QUOTES_FAILED";
      throw new WatchlistQuoteClientError(code);
    }
    if (
      !isRecord(payload) || payload.ok !== true || !isRecord(payload.quotes) ||
      !Array.isArray(payload.unavailable) ||
      !payload.unavailable.every((ticker) => typeof ticker === "string")
    ) throw new WatchlistQuoteClientError("WATCHLIST_QUOTES_FAILED");

    const quotes: Record<string, LiveQuote> = {};
    for (const [ticker, value] of Object.entries(payload.quotes)) {
      const quote = parseLiveQuote(value);
      if (!quote || quote.provider !== "finnhub" || quote.symbol !== ticker) {
        throw new WatchlistQuoteClientError("WATCHLIST_QUOTES_FAILED");
      }
      quotes[ticker] = quote;
    }
    return { quotes, unavailable: payload.unavailable };
  } catch (error) {
    if (error instanceof WatchlistQuoteClientError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new WatchlistQuoteClientError("NETWORK_ERROR");
  }
}

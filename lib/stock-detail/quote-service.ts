import "server-only";

import {
  fetchFinnhubLiveQuote,
  isFinnhubConfigured,
} from "@/lib/live-quotes/finnhub";
import { isValidTicker, normalizeTicker } from "@/lib/watchlist";
import type { LiveQuote } from "@/types/live-quote";

export class StockQuoteServiceError extends Error {
  constructor(readonly code: "INVALID_TICKER" | "LIVE_QUOTE_NOT_CONFIGURED" | "LIVE_QUOTE_FAILED") {
    super(code);
    this.name = "StockQuoteServiceError";
  }
}

export async function getStockDetailQuote(ticker: string, force = false): Promise<LiveQuote> {
  const normalizedTicker = normalizeTicker(ticker);
  if (!isValidTicker(normalizedTicker)) throw new StockQuoteServiceError("INVALID_TICKER");
  if (!isFinnhubConfigured()) throw new StockQuoteServiceError("LIVE_QUOTE_NOT_CONFIGURED");
  try {
    return await fetchFinnhubLiveQuote(normalizedTicker, force);
  } catch {
    throw new StockQuoteServiceError("LIVE_QUOTE_FAILED");
  }
}

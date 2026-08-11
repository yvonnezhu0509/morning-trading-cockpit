import { parseLiveQuote } from "@/lib/live-quotes/client-validation";
import type { LiveQuote } from "@/types/live-quote";
const errorCodes = new Set([
  "UNAUTHORIZED",
  "INVALID_TICKER",
  "LIVE_QUOTE_NOT_CONFIGURED",
  "LIVE_QUOTE_FAILED",
]);

export class StockQuoteClientError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "StockQuoteClientError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function responseErrorCode(value: unknown): string {
  if (!isRecord(value) || typeof value.code !== "string" || !errorCodes.has(value.code)) {
    return "LIVE_QUOTE_FAILED";
  }
  return value.code;
}

export async function requestStockDetailQuote(input: {
  ticker: string;
  force: boolean;
  signal: AbortSignal;
}): Promise<LiveQuote> {
  const params = new URLSearchParams({ ticker: input.ticker });
  if (input.force) params.set("refresh", "true");
  try {
    const response = await fetch(`/api/stock-detail/quote?${params}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal: input.signal,
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new StockQuoteClientError(responseErrorCode(payload));
    if (!isRecord(payload) || payload.ok !== true) throw new StockQuoteClientError("LIVE_QUOTE_FAILED");
    const quote = parseLiveQuote(payload.quote);
    if (!quote || quote.provider !== "finnhub") throw new StockQuoteClientError("LIVE_QUOTE_FAILED");
    return quote;
  } catch (error) {
    if (error instanceof StockQuoteClientError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new StockQuoteClientError("NETWORK_ERROR");
  }
}

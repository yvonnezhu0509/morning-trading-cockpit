import type { LiveQuote, LiveQuoteStatus } from "@/types/live-quote";

const statuses = new Set<LiveQuoteStatus>(["available", "unavailable", "provider_error"]);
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

function nullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function timestampOrNull(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && !Number.isNaN(Date.parse(value)));
}

function mapQuote(value: unknown): LiveQuote | null {
  if (!isRecord(value)) return null;
  const numberKeys = ["price", "change", "changePercent", "open", "high", "low", "previousClose"] as const;
  if (
    typeof value.symbol !== "string" || !value.symbol ||
    value.provider !== "finnhub" ||
    typeof value.status !== "string" || !statuses.has(value.status as LiveQuoteStatus) ||
    !numberKeys.every((key) => nullableNumber(value[key])) ||
    !timestampOrNull(value.providerTimestamp) ||
    !timestampOrNull(value.fetchedAt)
  ) return null;
  if (
    value.status === "available" &&
    (numberKeys.some((key) => value[key] === null) || typeof value.fetchedAt !== "string")
  ) return null;
  if (value.status !== "available" && numberKeys.some((key) => value[key] !== null)) return null;
  return value as unknown as LiveQuote;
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
    const quote = mapQuote(payload.quote);
    if (!quote) throw new StockQuoteClientError("LIVE_QUOTE_FAILED");
    return quote;
  } catch (error) {
    if (error instanceof StockQuoteClientError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new StockQuoteClientError("NETWORK_ERROR");
  }
}

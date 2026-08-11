import type { LiveQuote, LiveQuoteStatus } from "@/types/live-quote";

export type FinnhubQuotePayload = {
  c: number;
  d: number;
  dp: number;
  h: number;
  l: number;
  o: number;
  pc: number;
  t?: number;
};

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function providerTimestamp(seconds: number | undefined): string | null {
  if (seconds === undefined || seconds <= 0) return null;
  const timestamp = new Date(seconds * 1_000);
  return Number.isNaN(timestamp.getTime()) ? null : timestamp.toISOString();
}

export function parseFinnhubQuote(value: unknown): FinnhubQuotePayload | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const keys = ["c", "d", "dp", "h", "l", "o", "pc"] as const;
  if (!keys.every((key) => finiteNumber(record[key]))) return null;
  if (record.t !== undefined && (!finiteNumber(record.t) || record.t < 0)) return null;
  const quote: FinnhubQuotePayload = {
    c: record.c as number,
    d: record.d as number,
    dp: record.dp as number,
    h: record.h as number,
    l: record.l as number,
    o: record.o as number,
    pc: record.pc as number,
    ...(record.t === undefined ? {} : { t: record.t as number }),
  };
  if (quote.c <= 0 || quote.pc <= 0 || keys.every((key) => quote[key] === 0)) return null;
  if (quote.h < 0 || quote.l < 0 || quote.o < 0) return null;
  if (quote.h > 0 && quote.l > 0 && quote.h < quote.l) return null;
  return quote;
}

export function liveQuoteFromFinnhubPayload(
  symbol: string,
  quote: FinnhubQuotePayload,
  fetchedAt: string,
): LiveQuote {
  return {
    symbol,
    price: quote.c,
    change: quote.d,
    changePercent: quote.dp,
    open: quote.o,
    high: quote.h,
    low: quote.l,
    previousClose: quote.pc,
    provider: "finnhub",
    providerTimestamp: providerTimestamp(quote.t),
    fetchedAt,
    status: "available",
  };
}

export function unavailableLiveQuote(
  symbol: string,
  status: Exclude<LiveQuoteStatus, "available">,
): LiveQuote {
  return {
    symbol,
    price: null,
    change: null,
    changePercent: null,
    open: null,
    high: null,
    low: null,
    previousClose: null,
    provider: "finnhub",
    providerTimestamp: null,
    fetchedAt: null,
    status,
  };
}

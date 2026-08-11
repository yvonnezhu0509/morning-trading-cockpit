import type { LiveQuote, LiveQuoteStatus } from "@/types/live-quote";
import { parseFinnhubQuoteValue } from "./finnhub-parser.mjs";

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

function providerTimestamp(seconds: number | undefined): string | null {
  if (seconds === undefined || seconds <= 0) return null;
  const timestamp = new Date(seconds * 1_000);
  return Number.isNaN(timestamp.getTime()) ? null : timestamp.toISOString();
}

export function parseFinnhubQuote(value: unknown): FinnhubQuotePayload | null {
  return parseFinnhubQuoteValue(value) as FinnhubQuotePayload | null;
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

import "server-only";

import { LiveQuoteCache } from "@/lib/live-quotes/cache";
import { LIVE_QUOTE_DEDUPE_TTL_MS } from "@/lib/live-quotes/constants";
import {
  liveQuoteFromFinnhubPayload,
  parseFinnhubQuote,
  unavailableLiveQuote,
} from "@/lib/live-quotes/validation";
import type { LiveQuote } from "@/types/live-quote";

const FINNHUB_QUOTE_URL = "https://finnhub.io/api/v1/quote";
const FINNHUB_REQUEST_TIMEOUT_MS = 12_000;
const quoteCache = new LiveQuoteCache(LIVE_QUOTE_DEDUPE_TTL_MS);
const pendingQuotes = new Map<string, Promise<LiveQuote>>();
const requestVersions = new Map<string, number>();

function getFinnhubApiKey(): string {
  const apiKey = process.env.FINNHUB_API_KEY?.trim();
  if (!apiKey) throw new Error("FINNHUB_NOT_CONFIGURED");
  return apiKey;
}

export function isFinnhubConfigured(): boolean {
  return Boolean(process.env.FINNHUB_API_KEY?.trim());
}

async function requestFinnhubQuote(symbol: string): Promise<LiveQuote> {
  const url = new URL(FINNHUB_QUOTE_URL);
  url.searchParams.set("symbol", symbol);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FINNHUB_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: { "X-Finnhub-Token": getFinnhubApiKey(), Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) return unavailableLiveQuote(symbol, "provider_error");
    const payload: unknown = await response.json().catch(() => null);
    const quote = parseFinnhubQuote(payload);
    return quote
      ? liveQuoteFromFinnhubPayload(symbol, quote, new Date().toISOString())
      : unavailableLiveQuote(symbol, "unavailable");
  } catch (error) {
    if (error instanceof Error && error.message === "FINNHUB_NOT_CONFIGURED") throw error;
    return unavailableLiveQuote(symbol, "provider_error");
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchFinnhubLiveQuote(symbol: string, force = false): Promise<LiveQuote> {
  const normalizedSymbol = symbol.trim().toUpperCase();
  const cached = quoteCache.get(normalizedSymbol, Date.now(), force);
  if (cached) return cached;

  if (!force) {
    const pending = pendingQuotes.get(normalizedSymbol);
    if (pending) return pending;
  }

  const requestVersion = (requestVersions.get(normalizedSymbol) ?? 0) + 1;
  requestVersions.set(normalizedSymbol, requestVersion);
  const request = requestFinnhubQuote(normalizedSymbol).then((quote) => {
    if (requestVersions.get(normalizedSymbol) === requestVersion) {
      quoteCache.set(normalizedSymbol, quote, Date.now());
    }
    return quote;
  });
  pendingQuotes.set(normalizedSymbol, request);

  try {
    return await request;
  } finally {
    if (pendingQuotes.get(normalizedSymbol) === request) pendingQuotes.delete(normalizedSymbol);
  }
}

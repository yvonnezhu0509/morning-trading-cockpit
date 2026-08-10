import "server-only";

import { MARKET_CONTEXT_REQUEST_TIMEOUT_MS } from "@/lib/market-context/constants";
import {
  availableMarketContextQuote,
  parseFinnhubQuote,
  unavailableMarketContextQuote,
} from "@/lib/market-context/validation";
import type { AppErrorCode } from "@/lib/app-errors";
import type { MarketContextAssetDefinition, MarketContextQuote } from "@/types/market-context";

const FINNHUB_QUOTE_URL = "https://finnhub.io/api/v1/quote";

export class MarketContextProviderError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "MarketContextProviderError";
  }
}

function getFinnhubApiKey(): string {
  const apiKey = process.env.FINNHUB_API_KEY?.trim();
  if (!apiKey) throw new MarketContextProviderError("MARKET_CONTEXT_NOT_CONFIGURED");
  return apiKey;
}

export function assertMarketContextConfigured(): void {
  getFinnhubApiKey();
}

export async function fetchFinnhubMarketContextQuote(
  asset: MarketContextAssetDefinition,
): Promise<MarketContextQuote> {
  const apiKey = getFinnhubApiKey();
  const url = new URL(FINNHUB_QUOTE_URL);
  url.searchParams.set("symbol", asset.providerSymbol);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), MARKET_CONTEXT_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: { "X-Finnhub-Token": apiKey, Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) return unavailableMarketContextQuote(asset, "provider_error");
    const payload: unknown = await response.json().catch(() => null);
    const quote = parseFinnhubQuote(payload);
    return quote
      ? availableMarketContextQuote(asset, quote, new Date().toISOString())
      : unavailableMarketContextQuote(asset, "unavailable");
  } catch {
    return unavailableMarketContextQuote(asset, "provider_error");
  } finally {
    clearTimeout(timeout);
  }
}

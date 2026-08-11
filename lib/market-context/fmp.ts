import "server-only";

import { MARKET_CONTEXT_REQUEST_TIMEOUT_MS } from "@/lib/market-context/constants";
import {
  availableMarketContextQuote,
  parseFmpQuote,
  unavailableMarketContextQuote,
} from "@/lib/market-context/validation";
import type { MarketContextAssetDefinition, MarketContextQuote } from "@/types/market-context";

const FMP_QUOTE_URL = "https://financialmodelingprep.com/stable/quote";

function getFmpApiKey(): string | null {
  return process.env.FMP_API_KEY?.trim() || null;
}

export function isFmpConfigured(): boolean {
  return getFmpApiKey() !== null;
}

export async function fetchFmpMarketContextQuote(
  asset: MarketContextAssetDefinition,
): Promise<MarketContextQuote> {
  const apiKey = getFmpApiKey();
  if (!apiKey) return unavailableMarketContextQuote(asset, "unavailable", "fmp");

  const url = new URL(FMP_QUOTE_URL);
  url.searchParams.set("symbol", asset.providerSymbol);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), MARKET_CONTEXT_REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: { apikey: apiKey, Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) return unavailableMarketContextQuote(asset, "provider_error", "fmp");
    const payload: unknown = await response.json().catch(() => null);
    const fetchedAt = new Date().toISOString();
    const parsed = parseFmpQuote(payload, fetchedAt, asset.providerSymbol);
    return parsed.ok
      ? availableMarketContextQuote(
          asset,
          parsed.value.quote,
          fetchedAt,
          "fmp",
          parsed.value.providerTimestamp,
        )
      : unavailableMarketContextQuote(asset, parsed.status, "fmp");
  } catch {
    return unavailableMarketContextQuote(asset, "provider_error", "fmp");
  } finally {
    clearTimeout(timeout);
  }
}

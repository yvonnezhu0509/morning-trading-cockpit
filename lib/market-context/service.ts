import "server-only";

import { MarketContextSnapshotCache } from "@/lib/market-context/cache";
import { MARKET_CONTEXT_CONCURRENCY, MARKET_CONTEXT_UNIVERSE } from "@/lib/market-context/constants";
import { MarketContextProviderError } from "@/lib/market-context/errors";
import { fetchFmpMarketContextQuote, isFmpConfigured } from "@/lib/market-context/fmp";
import {
  fetchFinnhubMarketContextQuote,
  isFinnhubConfigured,
} from "@/lib/market-context/finnhub";
import { applyFmpIndexFallback } from "@/lib/market-context/provider-policy";
import {
  createMarketContextSnapshot,
  isWholeMarketContextProviderFailure,
  unavailableMarketContextQuote,
} from "@/lib/market-context/validation";
import type { MarketContextAssetDefinition, MarketContextQuote, MarketContextSnapshot } from "@/types/market-context";

// Ephemeral process-local cache only. It is neither persistent nor user-specific.
const snapshotCache = new MarketContextSnapshotCache();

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
  await Promise.all(Array.from({ length: Math.min(concurrency, values.length) }, runWorker));
  return results;
}

async function safelyFetchFinnhubQuote(
  asset: MarketContextAssetDefinition,
  configured: boolean,
): Promise<MarketContextQuote> {
  if (!configured) return unavailableMarketContextQuote(asset, "provider_error", "finnhub");
  try {
    return await fetchFinnhubMarketContextQuote(asset);
  } catch {
    return unavailableMarketContextQuote(asset, "provider_error", "finnhub");
  }
}

async function safelyFetchFmpQuote(asset: MarketContextAssetDefinition): Promise<MarketContextQuote> {
  try {
    return await fetchFmpMarketContextQuote(asset);
  } catch {
    return unavailableMarketContextQuote(asset, "provider_error", "fmp");
  }
}

async function fetchQuoteWithProviderFallback(
  asset: MarketContextAssetDefinition,
  providers: { finnhub: boolean; fmp: boolean },
): Promise<MarketContextQuote> {
  const finnhubQuote = await safelyFetchFinnhubQuote(asset, providers.finnhub);
  return applyFmpIndexFallback({
    asset,
    finnhubQuote,
    fetchFmp: providers.fmp ? safelyFetchFmpQuote : undefined,
  });
}

function configuredProviders(): { finnhub: boolean; fmp: boolean } {
  const providers = { finnhub: isFinnhubConfigured(), fmp: isFmpConfigured() };
  if (!providers.finnhub && !providers.fmp) {
    throw new MarketContextProviderError("MARKET_CONTEXT_NOT_CONFIGURED");
  }
  return providers;
}

export async function getMarketContextSnapshot(refresh = false): Promise<MarketContextSnapshot> {
  const now = Date.now();
  const cached = snapshotCache.get(now, refresh);
  if (cached) return cached;

  const providers = configuredProviders();
  const assets = await mapWithConcurrency(
    MARKET_CONTEXT_UNIVERSE,
    MARKET_CONTEXT_CONCURRENCY,
    (asset) => fetchQuoteWithProviderFallback(asset, providers),
  );
  if (isWholeMarketContextProviderFailure(assets)) {
    throw new MarketContextProviderError("MARKET_CONTEXT_PROVIDER_FAILED");
  }
  const snapshot = createMarketContextSnapshot(assets, new Date().toISOString());
  snapshotCache.set(snapshot, Date.now());
  return snapshot;
}

import "server-only";

import { MarketContextSnapshotCache } from "@/lib/market-context/cache";
import { MARKET_CONTEXT_CONCURRENCY, MARKET_CONTEXT_UNIVERSE } from "@/lib/market-context/constants";
import {
  assertMarketContextConfigured,
  fetchFinnhubMarketContextQuote,
  MarketContextProviderError,
} from "@/lib/market-context/finnhub";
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

async function safelyFetchQuote(asset: MarketContextAssetDefinition): Promise<MarketContextQuote> {
  try {
    return await fetchFinnhubMarketContextQuote(asset);
  } catch (error) {
    if (error instanceof MarketContextProviderError && error.code === "MARKET_CONTEXT_NOT_CONFIGURED") throw error;
    return unavailableMarketContextQuote(asset, "provider_error");
  }
}

export async function getMarketContextSnapshot(refresh = false): Promise<MarketContextSnapshot> {
  const now = Date.now();
  const cached = snapshotCache.get(now, refresh);
  if (cached) return cached;

  assertMarketContextConfigured();
  const assets = await mapWithConcurrency(
    MARKET_CONTEXT_UNIVERSE,
    MARKET_CONTEXT_CONCURRENCY,
    safelyFetchQuote,
  );
  if (isWholeMarketContextProviderFailure(assets)) {
    throw new MarketContextProviderError("MARKET_CONTEXT_PROVIDER_FAILED");
  }
  const snapshot = createMarketContextSnapshot(assets, new Date().toISOString());
  snapshotCache.set(snapshot, Date.now());
  return snapshot;
}

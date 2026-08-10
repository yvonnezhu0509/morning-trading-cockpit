import type { MarketContextSnapshot } from "@/types/market-context";

type CacheEntry = { snapshot: MarketContextSnapshot; expiresAt: number };

export const MARKET_CONTEXT_SUCCESS_TTL_MS = 60_000;

export class MarketContextSnapshotCache {
  private entry: CacheEntry | undefined;

  get(now: number, refresh: boolean): MarketContextSnapshot | null {
    if (refresh || !this.entry || this.entry.expiresAt <= now) return null;
    return this.entry.snapshot;
  }

  set(snapshot: MarketContextSnapshot, now: number): void {
    this.entry = { snapshot, expiresAt: now + MARKET_CONTEXT_SUCCESS_TTL_MS };
  }
}

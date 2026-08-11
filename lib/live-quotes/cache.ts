import type { LiveQuote } from "@/types/live-quote";

type CacheEntry = { quote: LiveQuote; expiresAt: number };

export class LiveQuoteCache {
  private readonly entries = new Map<string, CacheEntry>();
  private readonly ttlMs: number;

  constructor(ttlMs: number) {
    this.ttlMs = ttlMs;
  }

  get(symbol: string, now: number, force = false): LiveQuote | null {
    if (force) return null;
    const entry = this.entries.get(symbol);
    if (!entry || entry.expiresAt <= now) {
      if (entry) this.entries.delete(symbol);
      return null;
    }
    return entry.quote;
  }

  set(symbol: string, quote: LiveQuote, now: number): void {
    this.entries.set(symbol, { quote, expiresAt: now + this.ttlMs });
  }
}

import type { MarketContextAssetDefinition, MarketContextQuote, MarketContextSnapshot } from "@/types/market-context";

type FinnhubQuotePayload = { c: number; d: number; dp: number; h: number; l: number; o: number; pc: number };

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function parseFinnhubQuote(value: unknown): FinnhubQuotePayload | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const keys = ["c", "d", "dp", "h", "l", "o", "pc"] as const;
  if (!keys.every((key) => finiteNumber(record[key]))) return null;
  const quote = Object.fromEntries(keys.map((key) => [key, record[key]])) as FinnhubQuotePayload;
  if (quote.c <= 0 || quote.pc <= 0 || keys.every((key) => quote[key] === 0)) return null;
  if (quote.h < 0 || quote.l < 0 || quote.o < 0 || quote.pc < 0) return null;
  if (quote.h > 0 && quote.l > 0 && quote.h < quote.l) return null;
  return quote;
}

function emptyValues() {
  return {
    current: null,
    change: null,
    changePercent: null,
    open: null,
    high: null,
    low: null,
    previousClose: null,
  } as const;
}

function quoteDefinition(asset: MarketContextAssetDefinition): Omit<MarketContextAssetDefinition, "id"> & { assetId: string } {
  const { id, ...definition } = asset;
  return { assetId: id, ...definition };
}

export function unavailableMarketContextQuote(
  asset: MarketContextAssetDefinition,
  status: "unavailable" | "provider_error",
): MarketContextQuote {
  return { ...quoteDefinition(asset), status, ...emptyValues(), fetchedAt: null };
}

export function availableMarketContextQuote(
  asset: MarketContextAssetDefinition,
  quote: FinnhubQuotePayload,
  fetchedAt: string,
): MarketContextQuote {
  return {
    ...quoteDefinition(asset),
    status: "available",
    current: quote.c,
    change: quote.d,
    changePercent: quote.dp,
    open: quote.o,
    high: quote.h,
    low: quote.l,
    previousClose: quote.pc,
    fetchedAt,
  };
}

export function createMarketContextSnapshot(assets: MarketContextQuote[], asOf: string): MarketContextSnapshot {
  return { asOf, assets };
}

export function isWholeMarketContextProviderFailure(assets: readonly MarketContextQuote[]): boolean {
  return assets.length > 0 && assets.every((asset) => asset.status === "provider_error");
}

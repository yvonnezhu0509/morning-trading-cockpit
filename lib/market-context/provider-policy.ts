import type { MarketContextAssetDefinition, MarketContextQuote } from "@/types/market-context";

const FMP_INDEX_FALLBACK_ASSET_IDS = new Set(["spx", "vix"]);

export type MarketContextQuoteFetcher = (
  asset: MarketContextAssetDefinition,
) => Promise<MarketContextQuote>;

export function supportsFmpIndexFallback(asset: MarketContextAssetDefinition): boolean {
  return FMP_INDEX_FALLBACK_ASSET_IDS.has(asset.id);
}

export async function applyFmpIndexFallback(input: {
  asset: MarketContextAssetDefinition;
  finnhubQuote: MarketContextQuote;
  fetchFmp?: MarketContextQuoteFetcher;
}): Promise<MarketContextQuote> {
  if (
    input.finnhubQuote.status === "available" ||
    !supportsFmpIndexFallback(input.asset) ||
    !input.fetchFmp
  ) return input.finnhubQuote;

  return input.fetchFmp(input.asset);
}

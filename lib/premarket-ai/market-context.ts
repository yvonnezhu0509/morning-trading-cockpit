import type {
  PremarketAiMarketContext,
  PremarketAiMarketContextAvailableAsset,
} from "@/types/premarket-ai";
import type {
  MarketContextAssetDefinition,
  MarketContextQuote,
  MarketContextSnapshot,
} from "@/types/market-context";

function normalizedNumber(value: number): number {
  return Number(value.toFixed(6));
}

function validAvailableQuote(quote: MarketContextQuote | undefined): quote is MarketContextQuote & {
  status: "available";
  current: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  previousClose: number;
  fetchedAt: string;
} {
  if (!quote || quote.status !== "available" || typeof quote.fetchedAt !== "string" || Number.isNaN(Date.parse(quote.fetchedAt))) return false;
  return [quote.current, quote.change, quote.changePercent, quote.open, quote.high, quote.low, quote.previousClose]
    .every((value) => typeof value === "number" && Number.isFinite(value));
}

export function unavailablePremarketAiMarketContext(
  universe: readonly MarketContextAssetDefinition[],
): PremarketAiMarketContext {
  return {
    status: "unavailable",
    availableAssets: [],
    unavailableAssets: universe.map((asset) => ({
      assetId: asset.id,
      displaySymbol: asset.displaySymbol,
      status: "unavailable",
    })),
  };
}

export function normalizeMarketContextForPremarketAi(
  snapshot: MarketContextSnapshot,
  universe: readonly MarketContextAssetDefinition[],
): PremarketAiMarketContext {
  const byId = new Map(snapshot.assets.map((quote) => [quote.assetId, quote]));
  const availableAssets: PremarketAiMarketContextAvailableAsset[] = [];
  const unavailableAssets: PremarketAiMarketContext["unavailableAssets"] = [];

  for (const definition of universe) {
    const quote = byId.get(definition.id);
    if (validAvailableQuote(quote)) {
      availableAssets.push({
        assetId: definition.id,
        displaySymbol: definition.displaySymbol,
        displayName: definition.displayName,
        assetType: definition.assetType,
        role: definition.role,
        status: "available",
        current: normalizedNumber(quote.current),
        change: normalizedNumber(quote.change),
        changePercent: normalizedNumber(quote.changePercent),
        open: normalizedNumber(quote.open),
        high: normalizedNumber(quote.high),
        low: normalizedNumber(quote.low),
        previousClose: normalizedNumber(quote.previousClose),
        fetchedAt: quote.fetchedAt,
      });
    } else {
      unavailableAssets.push({
        assetId: definition.id,
        displaySymbol: definition.displaySymbol,
        status: quote?.status === "provider_error" ? "provider_error" : "unavailable",
      });
    }
  }

  return {
    status: availableAssets.length ? "available" : "unavailable",
    availableAssets,
    unavailableAssets,
  };
}

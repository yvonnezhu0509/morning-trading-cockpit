import "server-only";

import {
  fetchFinnhubLiveQuote,
  isFinnhubConfigured,
} from "@/lib/live-quotes/finnhub";
import { marketContextQuoteFromLiveQuote } from "@/lib/market-context/validation";
import type { MarketContextAssetDefinition, MarketContextQuote } from "@/types/market-context";

export { isFinnhubConfigured };

export async function fetchFinnhubMarketContextQuote(
  asset: MarketContextAssetDefinition,
  force = false,
): Promise<MarketContextQuote> {
  return marketContextQuoteFromLiveQuote(
    asset,
    await fetchFinnhubLiveQuote(asset.providerSymbol, force),
  );
}

import type { LiveQuoteStatus, MarketDataProvider } from "@/types/live-quote";

export const MARKET_CONTEXT_ASSET_TYPES = ["index", "etf"] as const;
export const MARKET_CONTEXT_ROLES = [
  "broad_market",
  "growth_tech",
  "volatility",
  "small_caps",
  "semiconductors",
  "software",
] as const;
export const MARKET_CONTEXT_QUOTE_STATUSES = ["available", "unavailable", "provider_error"] as const;

export type MarketContextAssetType = (typeof MARKET_CONTEXT_ASSET_TYPES)[number];
export type MarketContextRole = (typeof MARKET_CONTEXT_ROLES)[number];
export type MarketContextQuoteStatus = LiveQuoteStatus;
export type MarketContextQuoteCapability = "supported" | "experimental";
export type MarketContextProvider = MarketDataProvider;

export type MarketContextAssetDefinition = {
  id: string;
  displaySymbol: string;
  displayName: string;
  assetType: MarketContextAssetType;
  role: MarketContextRole;
  provider: "finnhub";
  providerSymbol: string;
  tradingViewSymbol: string;
  tradingViewUrl: string;
  quoteCapability: MarketContextQuoteCapability;
};

export type MarketContextQuote = Omit<
  MarketContextAssetDefinition,
  "id" | "provider" | "tradingViewSymbol" | "tradingViewUrl"
> & {
  assetId: string;
  provider: MarketContextProvider;
  status: MarketContextQuoteStatus;
  current: number | null;
  change: number | null;
  changePercent: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  previousClose: number | null;
  providerTimestamp: string | null;
  fetchedAt: string | null;
};

export type MarketContextSnapshot = {
  asOf: string;
  assets: MarketContextQuote[];
};

export type MarketContextSuccessResponse = {
  ok: true;
  snapshot: MarketContextSnapshot;
};

export type MarketContextErrorResponse = {
  ok: false;
  code: string;
};

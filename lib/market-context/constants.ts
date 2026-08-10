import type { MarketContextAssetDefinition } from "@/types/market-context";

export const MARKET_CONTEXT_REQUEST_TIMEOUT_MS = 12_000;
export const MARKET_CONTEXT_CONCURRENCY = 4;

export const MARKET_CONTEXT_UNIVERSE = [
  { id: "spx", displaySymbol: "SPX", displayName: "S&P 500 Index", assetType: "index", role: "broad_market", provider: "finnhub", providerSymbol: "^GSPC", quoteCapability: "experimental" },
  { id: "spy", displaySymbol: "SPY", displayName: "SPDR S&P 500 ETF Trust", assetType: "etf", role: "broad_market", provider: "finnhub", providerSymbol: "SPY", quoteCapability: "supported" },
  { id: "voo", displaySymbol: "VOO", displayName: "Vanguard S&P 500 ETF", assetType: "etf", role: "broad_market", provider: "finnhub", providerSymbol: "VOO", quoteCapability: "supported" },
  { id: "ndx", displaySymbol: "NDX", displayName: "Nasdaq-100 Index", assetType: "index", role: "growth_tech", provider: "finnhub", providerSymbol: "^NDX", quoteCapability: "experimental" },
  { id: "qqq", displaySymbol: "QQQ", displayName: "Invesco QQQ Trust", assetType: "etf", role: "growth_tech", provider: "finnhub", providerSymbol: "QQQ", quoteCapability: "supported" },
  { id: "vix", displaySymbol: "VIX", displayName: "CBOE Volatility Index", assetType: "index", role: "volatility", provider: "finnhub", providerSymbol: "^VIX", quoteCapability: "experimental" },
  { id: "iwm", displaySymbol: "IWM", displayName: "iShares Russell 2000 ETF", assetType: "etf", role: "small_caps", provider: "finnhub", providerSymbol: "IWM", quoteCapability: "supported" },
  { id: "smh", displaySymbol: "SMH", displayName: "VanEck Semiconductor ETF", assetType: "etf", role: "semiconductors", provider: "finnhub", providerSymbol: "SMH", quoteCapability: "supported" },
] as const satisfies readonly MarketContextAssetDefinition[];

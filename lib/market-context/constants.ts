import type { MarketContextAssetDefinition } from "@/types/market-context";

export const MARKET_CONTEXT_REQUEST_TIMEOUT_MS = 12_000;
export const MARKET_CONTEXT_CONCURRENCY = 4;

export const MARKET_CONTEXT_UNIVERSE = [
  { id: "spx", displaySymbol: "SPX", displayName: "S&P 500 Index", assetType: "index", role: "broad_market", provider: "finnhub", providerSymbol: "^GSPC", tradingViewSymbol: "SP:SPX", tradingViewUrl: "https://www.tradingview.com/symbols/SP-SPX/", quoteCapability: "experimental" },
  { id: "ndx", displaySymbol: "NDX", displayName: "Nasdaq-100 Index", assetType: "index", role: "growth_tech", provider: "finnhub", providerSymbol: "^NDX", tradingViewSymbol: "NASDAQ:NDX", tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-NDX/", quoteCapability: "experimental" },
  { id: "vix", displaySymbol: "VIX", displayName: "CBOE Volatility Index", assetType: "index", role: "volatility", provider: "finnhub", providerSymbol: "^VIX", tradingViewSymbol: "CBOE:VIX", tradingViewUrl: "https://www.tradingview.com/symbols/CBOE-VIX/", quoteCapability: "experimental" },
  { id: "iwm", displaySymbol: "IWM", displayName: "iShares Russell 2000 ETF", assetType: "etf", role: "small_caps", provider: "finnhub", providerSymbol: "IWM", tradingViewSymbol: "AMEX:IWM", tradingViewUrl: "https://www.tradingview.com/symbols/AMEX-IWM/", quoteCapability: "supported" },
  { id: "qqq", displaySymbol: "QQQ", displayName: "Invesco QQQ Trust", assetType: "etf", role: "growth_tech", provider: "finnhub", providerSymbol: "QQQ", tradingViewSymbol: "NASDAQ:QQQ", tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-QQQ/", quoteCapability: "supported" },
  { id: "smh", displaySymbol: "SMH", displayName: "VanEck Semiconductor ETF", assetType: "etf", role: "semiconductors", provider: "finnhub", providerSymbol: "SMH", tradingViewSymbol: "NASDAQ:SMH", tradingViewUrl: "https://www.tradingview.com/symbols/NASDAQ-SMH/", quoteCapability: "supported" },
  { id: "igv", displaySymbol: "IGV", displayName: "iShares Expanded Tech-Software Sector ETF", assetType: "etf", role: "software", provider: "finnhub", providerSymbol: "IGV", tradingViewSymbol: "CBOE:IGV", tradingViewUrl: "https://www.tradingview.com/symbols/CBOE-IGV/", quoteCapability: "supported" },
] as const satisfies readonly MarketContextAssetDefinition[];

export const MARKET_CONTEXT_GROUPS = [
  {
    id: "market",
    labelKey: "marketContext.group.market",
    assetIds: ["spx", "ndx", "vix", "iwm"],
  },
  {
    id: "technology",
    labelKey: "marketContext.group.technology",
    assetIds: ["qqq", "smh", "igv"],
  },
] as const;

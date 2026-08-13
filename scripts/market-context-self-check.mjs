import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { MARKET_CONTEXT_SUCCESS_TTL_MS, MarketContextSnapshotCache } from "../lib/market-context/cache.ts";
import { MARKET_CONTEXT_GROUPS, MARKET_CONTEXT_UNIVERSE } from "../lib/market-context/constants.ts";
import { formatMarketContextValue } from "../lib/market-context/format.ts";
import { applyFmpIndexFallback, supportsFmpIndexFallback } from "../lib/market-context/provider-policy.ts";
import {
  createTradingViewMarketChartOptions,
  DEFAULT_MARKET_CONTEXT_CHART_MODE,
  TRADINGVIEW_ADVANCED_CHART_SCRIPT_URL,
  tradingViewLocale,
} from "../lib/market-context/tradingview.ts";
import { normalizeMarketContextForPremarketAi } from "../lib/premarket-ai/market-context.ts";
import {
  availableMarketContextQuote,
  createMarketContextSnapshot,
  isWholeMarketContextProviderFailure,
  parseFmpQuote,
  parseFinnhubQuote,
  unavailableMarketContextQuote,
} from "../lib/market-context/validation.ts";

const bySymbol = new Map(MARKET_CONTEXT_UNIVERSE.map((asset) => [asset.displaySymbol, asset]));
const expectedSymbols = ["SPX", "NDX", "VIX", "IWM", "QQQ", "SMH", "IGV"];
assert.equal(MARKET_CONTEXT_UNIVERSE.length, 7, "Market Context must contain exactly seven assets");
assert.deepEqual(MARKET_CONTEXT_UNIVERSE.map((asset) => asset.displaySymbol), expectedSymbols);
for (const symbol of expectedSymbols) {
  assert.equal(bySymbol.has(symbol), true, `default universe must include ${symbol}`);
}
assert.equal(bySymbol.has("SPY"), false, "SPY must be removed from Market Context");
assert.equal(bySymbol.has("VOO"), false, "VOO must be removed from Market Context");
for (const symbol of ["SPX", "NDX", "VIX"]) assert.equal(bySymbol.get(symbol).assetType, "index");
for (const symbol of ["IWM", "QQQ", "SMH", "IGV"]) assert.equal(bySymbol.get(symbol).assetType, "etf");
assert.equal(bySymbol.get("VIX").role, "volatility");
assert.equal(bySymbol.get("SMH").role, "semiconductors");
assert.equal(bySymbol.get("IGV").role, "software");
assert.equal(bySymbol.get("IGV").provider, "finnhub");
assert.equal(bySymbol.get("IGV").providerSymbol, "IGV");
assert.equal(bySymbol.get("SPX").providerSymbol, "^GSPC");
assert.equal(bySymbol.get("NDX").providerSymbol, "^NDX");
assert.equal(bySymbol.get("VIX").providerSymbol, "^VIX");
assert.notEqual(bySymbol.get("SPX").displaySymbol, bySymbol.get("SPX").providerSymbol, "display and provider symbols must remain separate");
assert.equal(bySymbol.get("SPX").quoteCapability, "experimental");
assert.equal(bySymbol.get("IGV").quoteCapability, "supported");

const groupSymbols = (groupId) => {
  const group = MARKET_CONTEXT_GROUPS.find((item) => item.id === groupId);
  assert.ok(group, `missing ${groupId} Market Context group`);
  const byId = new Map(MARKET_CONTEXT_UNIVERSE.map((asset) => [asset.id, asset.displaySymbol]));
  return group.assetIds.map((assetId) => byId.get(assetId));
};
assert.equal(MARKET_CONTEXT_GROUPS.length, 2);
assert.deepEqual(groupSymbols("market"), ["SPX", "NDX", "VIX", "IWM"]);
assert.deepEqual(groupSymbols("technology"), ["QQQ", "SMH", "IGV"]);

const tradingViewSymbols = {
  SPX: "SP:SPX",
  NDX: "NASDAQ:NDX",
  VIX: "CBOE:VIX",
  IWM: "AMEX:IWM",
  QQQ: "NASDAQ:QQQ",
  SMH: "NASDAQ:SMH",
  IGV: "CBOE:IGV",
};
for (const [displaySymbol, tradingViewSymbol] of Object.entries(tradingViewSymbols)) {
  const asset = bySymbol.get(displaySymbol);
  assert.equal(asset.tradingViewSymbol, tradingViewSymbol);
  assert.match(asset.tradingViewUrl, /^https:\/\/www\.tradingview\.com\/symbols\/[A-Z]+-[A-Z]+\/$/);
}
assert.equal(bySymbol.get("VIX").tradingViewSymbol, "CBOE:VIX");
assert.notEqual(bySymbol.get("VIX").tradingViewSymbol, "CBOE:VX1!");
assert.doesNotMatch(bySymbol.get("VIX").tradingViewSymbol, /UVXY|VIXY|VX1!/);

assert.equal(DEFAULT_MARKET_CONTEXT_CHART_MODE, "line");
const lineChartOptions = createTradingViewMarketChartOptions({
  symbol: "NASDAQ:QQQ",
  mode: "line",
  locale: "en-US",
});
const candleChartOptions = createTradingViewMarketChartOptions({
  symbol: "NASDAQ:QQQ",
  mode: "candles",
  locale: "zh-CN",
});
assert.equal(lineChartOptions.style, "2");
assert.equal(candleChartOptions.style, "1");
assert.equal(lineChartOptions.interval, "5");
assert.equal(candleChartOptions.interval, "5");
assert.equal(lineChartOptions.autosize, true);
assert.equal(lineChartOptions.timezone, "America/New_York");
assert.equal(lineChartOptions.allow_symbol_change, false);
assert.equal(tradingViewLocale("en-US"), "en");
assert.equal(tradingViewLocale("zh-CN"), "zh");
assert.equal(
  TRADINGVIEW_ADVANCED_CHART_SCRIPT_URL,
  "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js",
);

assert.equal(parseFinnhubQuote(null), null);
assert.equal(parseFinnhubQuote({ c: 0, d: 0, dp: 0, h: 0, l: 0, o: 0, pc: 0 }), null, "all-zero quote must be unavailable");
assert.equal(parseFinnhubQuote({ c: -1, d: 0, dp: 0, h: 1, l: 1, o: 1, pc: 1 }), null, "non-positive current value must be unavailable");
assert.equal(parseFinnhubQuote({ c: 100, d: 0, dp: 0, h: 0, l: 0, o: 0, pc: 0 }), null, "quote without a previous close must be unavailable");
assert.equal(parseFinnhubQuote({ c: 100, d: "1", dp: 1, h: 101, l: 99, o: 100, pc: 99 }), null, "invalid response shape must be unavailable");
const parsed = parseFinnhubQuote({ c: 100, d: 1, dp: 1.01, h: 102, l: 98, o: 99, pc: 99 });
assert.ok(parsed);

const fmpTimestamp = 1_704_067_200;
const fmpSpX = parseFmpQuote([{
  symbol: "^GSPC",
  name: "S&P 500",
  price: 5350.12,
  changePercentage: 3.89262,
  change: 200.42,
  dayLow: 5180.1,
  dayHigh: 5360.2,
  open: 5200.5,
  previousClose: 5149.7,
  timestamp: fmpTimestamp,
}], "2026-08-10T12:00:00.000Z", "^GSPC");
assert.equal(fmpSpX.ok, true, "a valid FMP SPX response must parse");
assert.equal(fmpSpX.value.quote.c, 5350.12);
assert.equal(fmpSpX.value.quote.d, 200.42);
assert.equal(fmpSpX.value.quote.dp, 3.89262, "FMP changePercentage must not be multiplied by 100");
assert.equal(fmpSpX.value.quote.h, 5360.2);
assert.equal(fmpSpX.value.quote.l, 5180.1);
assert.equal(fmpSpX.value.quote.o, 5200.5);
assert.equal(fmpSpX.value.quote.pc, 5149.7);
assert.equal(fmpSpX.value.providerTimestamp, "2024-01-01T00:00:00.000Z", "FMP Unix seconds must become a provider timestamp");

const fmpVix = parseFmpQuote([{
  symbol: "^VIX",
  name: "CBOE Volatility Index",
  price: 21.4,
  changePercentage: -2.282,
  change: -0.5,
  dayLow: 20.9,
  dayHigh: 22.1,
  open: 21.8,
  previousClose: 21.9,
  timestamp: fmpTimestamp,
}], "2026-08-10T12:00:00.000Z", "^VIX");
assert.equal(fmpVix.ok, true, "a valid FMP VIX response must parse");
assert.equal(fmpVix.value.quote.c, 21.4);
assert.equal(fmpVix.value.quote.dp, -2.282);
assert.deepEqual(parseFmpQuote([], "2026-08-10T12:00:00.000Z"), { ok: false, status: "unavailable" });
const premiumResult = parseFmpQuote(
  { "Error Message": "Premium subscription is required for this endpoint." },
  "2026-08-10T12:00:00.000Z",
);
assert.deepEqual(premiumResult, { ok: false, status: "provider_error" });
assert.doesNotMatch(JSON.stringify(premiumResult), /premium|subscription/i, "FMP provider text must not escape validation");

const fetchedAt = "2026-08-10T12:00:00.000Z";
const available = availableMarketContextQuote(bySymbol.get("IWM"), parsed, fetchedAt);
assert.equal(Object.hasOwn(available, "tradingViewSymbol"), false, "chart symbols must not alter the quote contract");
assert.equal(Object.hasOwn(available, "tradingViewUrl"), false, "chart URLs must not alter the quote contract");
const unavailable = unavailableMarketContextQuote(bySymbol.get("VIX"), "unavailable");
const providerError = unavailableMarketContextQuote(bySymbol.get("NDX"), "provider_error");
const partialSnapshot = createMarketContextSnapshot([available, unavailable, providerError], fetchedAt);
assert.equal(partialSnapshot.assets.length, 3, "partial unavailable assets must not prevent snapshot creation");
assert.equal(isWholeMarketContextProviderFailure(partialSnapshot.assets), false);
assert.equal(isWholeMarketContextProviderFailure([providerError]), true);

const fmpSpXQuote = availableMarketContextQuote(
  bySymbol.get("SPX"),
  fmpSpX.value.quote,
  fetchedAt,
  "fmp",
  fmpSpX.value.providerTimestamp,
);
const fmpVixQuote = availableMarketContextQuote(
  bySymbol.get("VIX"),
  fmpVix.value.quote,
  fetchedAt,
  "fmp",
  fmpVix.value.providerTimestamp,
);
assert.equal(fmpSpXQuote.provider, "fmp");
assert.equal(fmpVixQuote.provider, "fmp");

let fmpCalls = [];
const spxFallback = await applyFmpIndexFallback({
  asset: bySymbol.get("SPX"),
  finnhubQuote: unavailableMarketContextQuote(bySymbol.get("SPX"), "unavailable"),
  fetchFmp: async (asset) => {
    fmpCalls.push(asset.displaySymbol);
    return fmpSpXQuote;
  },
});
assert.equal(spxFallback, fmpSpXQuote, "SPX must fall back to FMP after Finnhub is unavailable");
const vixFallback = await applyFmpIndexFallback({
  asset: bySymbol.get("VIX"),
  finnhubQuote: unavailableMarketContextQuote(bySymbol.get("VIX"), "provider_error"),
  fetchFmp: async (asset) => {
    fmpCalls.push(asset.displaySymbol);
    return fmpVixQuote;
  },
});
assert.equal(vixFallback, fmpVixQuote, "VIX must fall back to FMP after a Finnhub provider error");
assert.deepEqual(fmpCalls, ["SPX", "VIX"]);

fmpCalls = [];
const ndxFinnhubUnavailable = unavailableMarketContextQuote(bySymbol.get("NDX"), "unavailable");
const ndxResult = await applyFmpIndexFallback({
  asset: bySymbol.get("NDX"),
  finnhubQuote: ndxFinnhubUnavailable,
  fetchFmp: async (asset) => {
    fmpCalls.push(asset.displaySymbol);
    return fmpSpXQuote;
  },
});
assert.equal(ndxResult, ndxFinnhubUnavailable, "NDX must remain unavailable without an FMP request");
assert.deepEqual(fmpCalls, []);
assert.equal(supportsFmpIndexFallback(bySymbol.get("NDX")), false);

for (const symbol of ["IWM", "QQQ", "SMH", "IGV"]) {
  const finnhubQuote = availableMarketContextQuote(bySymbol.get(symbol), parsed, fetchedAt);
  const result = await applyFmpIndexFallback({
    asset: bySymbol.get(symbol),
    finnhubQuote,
    fetchFmp: async (asset) => {
      fmpCalls.push(asset.displaySymbol);
      return fmpSpXQuote;
    },
  });
  assert.equal(result, finnhubQuote, `${symbol} must remain on Finnhub`);
  assert.equal(result.provider, "finnhub");
}
assert.deepEqual(fmpCalls, []);
const iwmWithoutFmpKey = await applyFmpIndexFallback({
  asset: bySymbol.get("IWM"),
  finnhubQuote: available,
});
assert.equal(iwmWithoutFmpKey, available, "a missing FMP key must not affect Finnhub ETF quotes");

const reversedAvailableQuotes = [...MARKET_CONTEXT_UNIVERSE]
  .reverse()
  .map((asset) => availableMarketContextQuote(asset, parsed, fetchedAt));
const normalizedAiContext = normalizeMarketContextForPremarketAi(
  createMarketContextSnapshot(reversedAvailableQuotes, fetchedAt),
  MARKET_CONTEXT_UNIVERSE,
);
assert.deepEqual(
  normalizedAiContext.availableAssets.map((asset) => asset.displaySymbol),
  expectedSymbols,
  "Premarket AI Market Context must use the stable universe order",
);

assert.equal(MARKET_CONTEXT_SUCCESS_TTL_MS, 8_000);
const cache = new MarketContextSnapshotCache();
cache.set(partialSnapshot, 1_000);
assert.equal(cache.get(8_999, false), partialSnapshot, "snapshot must be reused inside 8-second TTL");
assert.equal(cache.get(9_000, false), null, "snapshot must expire after 8 seconds");
cache.set(partialSnapshot, 1_000);
assert.equal(cache.get(2_000, true), null, "refresh=true must bypass a valid cache entry");

assert.equal(formatMarketContextValue(23145.32, "index", "en-US").includes("$"), false, "index formatter must not add a dollar sign");
assert.equal(formatMarketContextValue(512.34, "etf", "en-US").includes("$"), true, "ETF formatter may use USD formatting");

assert.notEqual(bySymbol.get("SPX").providerSymbol, "SPY");
assert.notEqual(bySymbol.get("SPX").providerSymbol, "VOO");
assert.notEqual(bySymbol.get("NDX").providerSymbol, "QQQ");
assert.notEqual(bySymbol.get("VIX").providerSymbol, "VIXY");
assert.notEqual(bySymbol.get("VIX").providerSymbol, "UVXY");

const finnhubSource = readFileSync(new URL("../lib/market-context/finnhub.ts", import.meta.url), "utf8");
assert.match(finnhubSource, /import "server-only"/);
assert.doesNotMatch(finnhubSource, /NEXT_PUBLIC_/);
assert.match(finnhubSource, /fetchFinnhubLiveQuote/);
const sharedFinnhubSource = readFileSync(new URL("../lib/live-quotes/finnhub.ts", import.meta.url), "utf8");
assert.match(sharedFinnhubSource, /import "server-only"/);
assert.match(sharedFinnhubSource, /process\.env\.FINNHUB_API_KEY/);
assert.match(sharedFinnhubSource, /X-Finnhub-Token/);
assert.doesNotMatch(sharedFinnhubSource, /NEXT_PUBLIC_/);
const fmpSource = readFileSync(new URL("../lib/market-context/fmp.ts", import.meta.url), "utf8");
assert.match(fmpSource, /import "server-only"/);
assert.match(fmpSource, /process\.env\.FMP_API_KEY/);
assert.doesNotMatch(fmpSource, /NEXT_PUBLIC_|MARKETDATA_API_TOKEN/);
assert.match(fmpSource, /financialmodelingprep\.com\/stable\/quote/);
assert.match(fmpSource, /searchParams\.set\("symbol", asset\.providerSymbol\)/);
assert.match(fmpSource, /headers:\s*\{ apikey: apiKey/);
assert.doesNotMatch(fmpSource, /searchParams\.set\(["']apikey/);
const serviceSource = readFileSync(new URL("../lib/market-context/service.ts", import.meta.url), "utf8");
assert.doesNotMatch(serviceSource, /watchlist_items|premarket_plans|premarket_plan_items|\.from\(["']|\.insert\(|\.update\(/i, "Market Context must not write Watchlist or Premarket Plan data");
assert.doesNotMatch(serviceSource, /premarket-ai|input-hash|prompt/i, "Market Context must not enter Premarket AI context in this phase");
assert.match(serviceSource, /applyFmpIndexFallback/);
assert.match(serviceSource, /!providers\.finnhub && !providers\.fmp/);
assert.doesNotMatch(serviceSource, /api\/market-context|MARKETDATA_API_TOKEN/);
const policySource = readFileSync(new URL("../lib/market-context/provider-policy.ts", import.meta.url), "utf8");
assert.match(policySource, /\["spx", "vix"\]/);
assert.doesNotMatch(policySource, /ndx|qqq/i, "FMP policy must not request NDX or proxy it with QQQ");
const routeSource = readFileSync(new URL("../app/api/market-context/route.ts", import.meta.url), "utf8");
assert.match(routeSource, /supabase\.auth\.getUser\(\)/);
assert.doesNotMatch(routeSource, /error\.message|error\.stack|String\(error\)/, "API must not expose raw provider errors");
assert.match(routeSource, /searchParams\.get\("refresh"\) === "true"/);
const clientSource = readFileSync(new URL("../lib/market-context/client.ts", import.meta.url), "utf8");
assert.match(clientSource, /method:\s*"GET"/);
assert.match(clientSource, /\["finnhub", "fmp"\]/, "the standard client contract must accept both quote providers");
assert.doesNotMatch(clientSource, /watchlist|premarket|method:\s*"POST"|\.insert\(|\.update\(/i);
const todaySource = readFileSync(new URL("../components/today/today-page.tsx", import.meta.url), "utf8");
assert.match(todaySource, /<TodayMarketSnapshot \/>/);
assert.doesNotMatch(todaySource, /MarketContextPanel|NewsScanPanel/);
assert.ok(
  todaySource.indexOf("<TodayMarketSnapshot") <
    todaySource.indexOf("<TodayAiNewsSummary"),
  "Today must show its compact Market Snapshot before news modules",
);
const premarketPageSource = readFileSync(new URL("../components/premarket/premarket-plan-page.tsx", import.meta.url), "utf8");
assert.ok(premarketPageSource.indexOf("<MarketContextPanel") < premarketPageSource.indexOf("<PremarketPlanOverview\n"), "Premarket Plan must show Market Context before the editable overview");
const premarketAiMarketContextSource = readFileSync(new URL("../lib/premarket-ai/market-context.ts", import.meta.url), "utf8");
assert.doesNotMatch(premarketAiMarketContextSource, /quote\.provider/, "provider selection must not change AI asset semantics");
const premarketAiPromptSource = readFileSync(new URL("../lib/premarket-ai/prompt.ts", import.meta.url), "utf8");
assert.match(premarketAiPromptSource, /software = software-sector benchmark/);
assert.match(premarketAiPromptSource, /IGV is a software-sector ETF/);
assert.match(premarketAiPromptSource, /IGV strength or weakness cannot by itself add CRM, NOW, PLTR/);
assert.match(premarketAiPromptSource, /Every focus stock requires ticker-specific evidence/);
assert.match(premarketAiPromptSource, /QQQ is a tradable ETF tracking the Nasdaq-100[\s\S]*must never be described as NDX values/);
const marketPanelSource = readFileSync(new URL("../components/market-context/market-context-panel.tsx", import.meta.url), "utf8");
const marketHookSource = readFileSync(new URL("../hooks/use-market-context-snapshot.ts", import.meta.url), "utf8");
assert.match(marketPanelSource, /MARKET_CONTEXT_GROUPS/);
assert.match(marketPanelSource, /useMarketContextSnapshot\(\)/);
assert.doesNotMatch(marketPanelSource, /useVisibilityAutoRefresh|requestMarketContext/);
assert.match(marketHookSource, /useVisibilityAutoRefresh/);
assert.match(marketHookSource, /MARKET_CONTEXT_AUTO_REFRESH_MS/);
assert.match(marketHookSource, /mergeMarketContextSnapshots/);
assert.doesNotMatch(marketPanelSource, /growthTech|group\.risk|group\.breadth/);
assert.match(marketPanelSource, /expandedAssetId/);
assert.match(marketPanelSource, /expandedAsset \? <MarketContextChartPanel/);
const marketCardSource = readFileSync(new URL("../components/market-context/market-context-card.tsx", import.meta.url), "utf8");
assert.match(marketCardSource, /aria-expanded=\{expanded\}/);
assert.match(marketCardSource, /marketContext\.chart\.show[\s\S]*marketContext\.chart\.hide|marketContext\.chart\.hide[\s\S]*marketContext\.chart\.show/);
const chartPanelSource = readFileSync(new URL("../components/market-context/market-context-chart-panel.tsx", import.meta.url), "utf8");
assert.match(chartPanelSource, /DEFAULT_MARKET_CONTEXT_CHART_MODE/);
assert.match(chartPanelSource, /setMode\("line"\)/);
assert.match(chartPanelSource, /setMode\("candles"\)/);
assert.match(chartPanelSource, /target="_blank"/);
assert.match(chartPanelSource, /rel="noopener noreferrer nofollow"/);
assert.match(chartPanelSource, /tradingview-widget-copyright/);
const chartWidgetSource = readFileSync(new URL("../components/market-context/tradingview-market-chart.tsx", import.meta.url), "utf8");
assert.match(chartWidgetSource, /"use client"/);
assert.match(chartWidgetSource, /document\.createElement\("script"\)/);
assert.match(chartWidgetSource, /MutationObserver/);
assert.match(chartWidgetSource, /container\.replaceChildren\(widget, script\)/);
assert.match(chartWidgetSource, /container\.replaceChildren\(\)/);
assert.match(chartWidgetSource, /\[locale, mode, symbol\]/);
assert.equal(
  existsSync(new URL("../app/api/market-context/candles/route.ts", import.meta.url)),
  false,
  "Market Context must not add a candle API",
);
assert.doesNotMatch(serviceSource, /candles|ohlc|resolution|TradingView/i, "quote providers must remain independent from the chart layer");
assert.doesNotMatch(premarketAiMarketContextSource, /tradingView|TradingView/i, "TradingView data must not enter Premarket AI context");
assert.equal(ndxFinnhubUnavailable.status, "unavailable");
assert.equal(bySymbol.get("NDX").tradingViewSymbol, "NASDAQ:NDX", "an unavailable NDX quote must retain an independent chart mapping");
const enDictionarySource = readFileSync(new URL("../i18n/dictionaries/en-US.ts", import.meta.url), "utf8");
const zhDictionarySource = readFileSync(new URL("../i18n/dictionaries/zh-CN.ts", import.meta.url), "utf8");
assert.match(enDictionarySource, /"marketContext\.group\.technology": "Technology"/);
assert.match(zhDictionarySource, /"marketContext\.group\.technology": "科技"/);
for (const key of ["show", "hide", "line", "candles", "openTradingView", "attribution", "unavailable"]) {
  assert.match(enDictionarySource, new RegExp(`"marketContext\\.chart\\.${key}"`));
  assert.match(zhDictionarySource, new RegExp(`"marketContext\\.chart\\.${key}"`));
}

console.log("Market Context pure-function self-check passed.");

import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { MARKET_CONTEXT_UNIVERSE } from "../lib/market-context/constants.ts";
import {
  createTradingViewChartOptions,
  TRADINGVIEW_WIDGET_LOAD_TIMEOUT_MS,
} from "../lib/market-context/tradingview.ts";
import {
  DEFAULT_STOCK_DETAIL_CHART_MODE,
  resolveTradingViewSymbol,
  STOCK_TRADINGVIEW_SYMBOLS,
} from "../lib/stock-detail/tradingview.ts";
import {
  canonicalizeStockTicker,
  getStockDetailHref,
} from "../lib/stock-detail/navigation.ts";
import { STARTER_WATCHLIST } from "../lib/watchlist.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");

const stockDetailRouteSource = read("app/stock-detail/page.tsx");
const stockDetailPageSource = read("components/stock-detail/stock-detail-page.tsx");
const stockDetailChartSource = read("components/stock-detail/stock-detail-chart.tsx");
const sharedWidgetSource = read("components/market-context/tradingview-market-chart.tsx");
const marketChartPanelSource = read("components/market-context/market-context-chart-panel.tsx");
const tickerLinkSource = read("components/stocks/stock-ticker-link.tsx");
const navigationSource = read("lib/stock-detail/navigation.ts");

assert.match(stockDetailRouteSource, /<StockDetailPage/);
assert.match(stockDetailPageSource, /<StockDetailChart/);
assert.doesNotMatch(stockDetailPageSource, /PlaceholderPage/);
assert.match(stockDetailRouteSource, /key=\{initialTicker \?\? "default-watchlist-stock"\}/);
assert.match(stockDetailPageSource, /router\.push\(getStockDetailHref\(event\.target\.value\)\)/);

assert.equal(canonicalizeStockTicker("  brk.b  "), "BRK.B");
assert.equal(getStockDetailHref("nvda"), "/stock-detail?ticker=NVDA");
assert.equal(getStockDetailHref(" brk.b "), "/stock-detail?ticker=BRK.B");
assert.equal(getStockDetailHref("TEST"), "/stock-detail?ticker=TEST");
assert.equal(getStockDetailHref("BRK/B"), "/stock-detail?ticker=BRK%2FB");
assert.equal(getStockDetailHref("A B"), "/stock-detail?ticker=A%20B");
assert.match(tickerLinkSource, /import Link from "next\/link"/);
assert.match(tickerLinkSource, /href=\{getStockDetailHref\(canonicalTicker\)\}/);
assert.doesNotMatch(tickerLinkSource, /window\.location|onClick=|<button/);

const tickerLinkConsumers = [
  "components/watchlist/watchlist-table.tsx",
  "components/premarket/premarket-plan-table.tsx",
  "components/premarket/premarket-ai-stock-card.tsx",
  "components/premarket/premarket-ai-overview.tsx",
  "components/news/ai-news-insights.tsx",
  "components/news/news-ai-analysis-result.tsx",
  "components/news/recent-news-list.tsx",
  "components/research/research-item-card.tsx",
];
for (const path of tickerLinkConsumers) {
  const source = read(path);
  assert.match(source, /StockTickerLink/, `${path} must expose structured ticker navigation`);
  assert.doesNotMatch(source, /window\.location/, `${path} must use normal Next.js navigation`);
  const usages = source.match(/<StockTickerLink\b[\s\S]*?\/>/g) ?? [];
  assert.ok(usages.length > 0, `${path} must use self-closing ticker links without nested controls`);
}
assert.doesNotMatch(
  `${tickerLinkSource}\n${navigationSource}`,
  /supabase|openai|TradingView|finnhub|financialmodelingprep|fetch\(|\/api\//i,
  "ticker navigation must remain independent from databases, AI, charts, and providers",
);

assert.equal(DEFAULT_STOCK_DETAIL_CHART_MODE, "candles");
assert.match(stockDetailChartSource, /DEFAULT_STOCK_DETAIL_CHART_MODE/);
const lineOptions = createTradingViewChartOptions({
  symbol: "NASDAQ:NVDA",
  mode: "line",
  locale: "en-US",
});
const candleOptions = createTradingViewChartOptions({
  symbol: "NASDAQ:NVDA",
  mode: "candles",
  locale: "en-US",
});
assert.equal(lineOptions.interval, "5");
assert.equal(candleOptions.interval, "5");
assert.equal(lineOptions.style, "2");
assert.equal(candleOptions.style, "1");
assert.equal(candleOptions.autosize, true);
assert.equal(candleOptions.hide_top_toolbar, false);
assert.equal(candleOptions.hide_side_toolbar, true);
assert.equal(candleOptions.allow_symbol_change, false);
assert.equal(candleOptions.timezone, "America/New_York");
assert.doesNotMatch(JSON.stringify(candleOptions), /extended|premarket|postmarket/i);

assert.match(
  stockDetailChartSource,
  /components\/market-context\/tradingview-market-chart/,
  "Stock Detail must reuse the existing TradingView widget component",
);
assert.match(marketChartPanelSource, /TradingViewMarketChart/);
assert.match(sharedWidgetSource, /document\.createElement\("script"\)/);

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    return entry.isDirectory()
      ? sourceFiles(path)
      : /\.(?:ts|tsx)$/.test(entry.name)
        ? [path]
        : [];
  });
}

const componentSources = sourceFiles(join(root, "components")).map((path) =>
  readFileSync(path, "utf8"),
);
assert.equal(
  componentSources.filter((source) =>
    source.includes('document.createElement("script")'),
  ).length,
  1,
  "there must be exactly one external TradingView script loader",
);

for (const [ticker] of STARTER_WATCHLIST) {
  const resolved = resolveTradingViewSymbol(ticker, MARKET_CONTEXT_UNIVERSE);
  assert.ok(resolved, `${ticker} must have a TradingView mapping`);
  assert.match(resolved.url, /^https:\/\/www\.tradingview\.com\/symbols\/[A-Z]+-[A-Z0-9.]+\/$/);
}

const berkshire = resolveTradingViewSymbol("brk.b", MARKET_CONTEXT_UNIVERSE);
assert.deepEqual(berkshire, {
  ticker: "BRK.B",
  symbol: "NYSE:BRK.B",
  url: "https://www.tradingview.com/symbols/NYSE-BRK.B/",
  source: "stock-detail",
});
assert.equal(resolveTradingViewSymbol("TEST", MARKET_CONTEXT_UNIVERSE), undefined);
assert.equal(resolveTradingViewSymbol("not a ticker", MARKET_CONTEXT_UNIVERSE), undefined);

for (const symbol of ["SPX", "NDX", "VIX", "IWM", "QQQ", "SMH", "IGV"]) {
  const expected = MARKET_CONTEXT_UNIVERSE.find(
    (asset) => asset.displaySymbol === symbol,
  );
  const resolved = resolveTradingViewSymbol(symbol, MARKET_CONTEXT_UNIVERSE);
  assert.equal(resolved?.symbol, expected?.tradingViewSymbol);
  assert.equal(resolved?.url, expected?.tradingViewUrl);
  assert.equal(resolved?.source, "market-context");
}
assert.equal(Object.hasOwn(STOCK_TRADINGVIEW_SYMBOLS, "QQQ"), false);
assert.equal(Object.hasOwn(STOCK_TRADINGVIEW_SYMBOLS, "SMH"), false);
assert.equal(Object.hasOwn(STOCK_TRADINGVIEW_SYMBOLS, "IGV"), false);

assert.match(stockDetailChartSource, /target="_blank"/);
assert.match(stockDetailChartSource, /rel="noopener noreferrer nofollow"/);
assert.match(stockDetailChartSource, /marketContext\.chart\.attribution/);
assert.match(stockDetailChartSource, /stockDetail\.chart\.unavailableForSymbol/);
assert.match(stockDetailChartSource, /h-\[400px\][\s\S]*sm:h-\[560px\]/);
assert.match(sharedWidgetSource, /animate-pulse/);
assert.match(sharedWidgetSource, /loadingLabel/);
assert.match(sharedWidgetSource, /MutationObserver/);
assert.ok(
  TRADINGVIEW_WIDGET_LOAD_TIMEOUT_MS >= 15_000,
  "slow third-party loads must have at least 15 seconds before failure",
);

const enDictionarySource = read("i18n/dictionaries/en-US.ts");
const zhDictionarySource = read("i18n/dictionaries/zh-CN.ts");
for (const key of [
  "stockDetail.chart.title",
  "stockDetail.chart.unavailableForSymbol",
  "marketContext.chart.line",
  "marketContext.chart.candles",
  "marketContext.chart.openTradingView",
  "marketContext.chart.loading",
  "marketContext.chart.attribution",
]) {
  assert.match(enDictionarySource, new RegExp(`"${key.replaceAll(".", "\\.")}"`));
  assert.match(zhDictionarySource, new RegExp(`"${key.replaceAll(".", "\\.")}"`));
}

assert.equal(
  existsSync(join(root, "app/api/stock-detail/candles/route.ts")),
  false,
  "Stock Detail must not add a candle/OHLC API",
);
const stockDetailSources = [
  stockDetailPageSource,
  stockDetailChartSource,
  read("lib/stock-detail/tradingview.ts"),
].join("\n");
assert.doesNotMatch(
  stockDetailSources,
  /openai|premarket-ai|ai-news|finnhub|financialmodelingprep|ohlc|candles\/route/i,
  "TradingView must remain isolated from AI and market-data providers",
);

const packageJson = JSON.parse(read("package.json"));
for (const dependency of [
  "lightweight-charts",
  "recharts",
  "chart.js",
  "react-chartjs-2",
]) {
  assert.equal(packageJson.dependencies?.[dependency], undefined);
  assert.equal(packageJson.devDependencies?.[dependency], undefined);
}

console.log("Stock Detail TradingView self-check passed.");

import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LiveQuoteCache } from "../lib/live-quotes/cache.ts";
import {
  CLOSED_MARKET_STALE_AFTER_MS,
  LIVE_QUOTE_DEDUPE_TTL_MS,
  MARKET_CONTEXT_AUTO_REFRESH_MS,
  OPEN_MARKET_STALE_AFTER_MS,
  STOCK_DETAIL_AUTO_REFRESH_MS,
  WATCHLIST_AUTO_REFRESH_MS,
  WATCHLIST_QUOTE_CONCURRENCY,
  WATCHLIST_VISIBLE_TICKERS_DEBOUNCE_MS,
  MAX_WATCHLIST_QUOTE_BATCH,
} from "../lib/live-quotes/constants.ts";
import { liveQuoteFromFinnhubPayload, parseFinnhubQuote } from "../lib/live-quotes/validation.ts";
import {
  markWatchlistQuoteFailures,
  mergeWatchlistQuoteResults,
} from "../lib/watchlist/quote-state.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");

assert.equal(MARKET_CONTEXT_AUTO_REFRESH_MS, 20_000);
assert.equal(STOCK_DETAIL_AUTO_REFRESH_MS, 10_000);
assert.equal(WATCHLIST_AUTO_REFRESH_MS, 30_000);
assert.equal(WATCHLIST_VISIBLE_TICKERS_DEBOUNCE_MS, 300);
assert.equal(MAX_WATCHLIST_QUOTE_BATCH, 12);
assert.equal(WATCHLIST_QUOTE_CONCURRENCY, 4);
assert.equal(LIVE_QUOTE_DEDUPE_TTL_MS, 5_000);
assert.equal(OPEN_MARKET_STALE_AFTER_MS, 120_000);
assert.equal(CLOSED_MARKET_STALE_AFTER_MS, 7 * 24 * 60 * 60_000);

const providerUnixSeconds = 1_786_441_800;
const payload = parseFinnhubQuote({
  c: 190.25,
  d: 1.5,
  dp: 0.79,
  h: 191,
  l: 187.2,
  o: 188,
  pc: 188.75,
  t: providerUnixSeconds,
});
assert.ok(payload);
const quote = liveQuoteFromFinnhubPayload("AAPL", payload, "2026-08-11T12:30:05.000Z");
assert.equal(quote.providerTimestamp, new Date(providerUnixSeconds * 1_000).toISOString());
assert.equal(quote.fetchedAt, "2026-08-11T12:30:05.000Z");
assert.notEqual(quote.providerTimestamp, quote.fetchedAt, "providerTimestamp and fetchedAt must remain distinct");

const cache = new LiveQuoteCache(LIVE_QUOTE_DEDUPE_TTL_MS);
cache.set("AAPL", quote, 1_000);
assert.equal(cache.get("AAPL", 5_999), quote);
assert.equal(cache.get("AAPL", 6_000), null);
cache.set("AAPL", quote, 1_000);
assert.equal(cache.get("AAPL", 1_001, true), null, "force refresh must bypass the short quote cache");

const oldQuote = { ...quote, price: 189, fetchedAt: "2026-08-11T12:29:00.000Z" };
const initialWatchlistQuoteState = {
  quotesByTicker: { AAPL: oldQuote },
  failedTickers: new Set(),
};
const partialWatchlistResult = mergeWatchlistQuoteResults(
  initialWatchlistQuoteState,
  ["AAPL", "NVDA"],
  {
    AAPL: {
      ...quote,
      status: "provider_error",
      price: null,
      change: null,
      changePercent: null,
      open: null,
      high: null,
      low: null,
      previousClose: null,
      providerTimestamp: null,
      fetchedAt: null,
    },
    NVDA: { ...quote, symbol: "NVDA", price: 210 },
  },
);
assert.equal(partialWatchlistResult.quotesByTicker.AAPL, oldQuote, "a failed ticker refresh must preserve its last successful quote");
assert.equal(partialWatchlistResult.quotesByTicker.NVDA.price, 210, "one failed ticker must not discard another ticker's success");
assert.equal(partialWatchlistResult.failedTickers.has("AAPL"), true);
const failedBatchState = markWatchlistQuoteFailures(initialWatchlistQuoteState, ["AAPL"]);
assert.equal(failedBatchState.quotesByTicker.AAPL, oldQuote, "a failed batch request must preserve existing quotes");

const freshnessSource = read("lib/live-quotes/freshness.ts");
assert.match(freshnessSource, /isUsRegularMarketSession/);
assert.match(freshnessSource, /OPEN_MARKET_STALE_AFTER_MS/);
assert.match(freshnessSource, /CLOSED_MARKET_STALE_AFTER_MS/);
assert.match(freshnessSource, /isUsMarketHoliday/);
assert.match(freshnessSource, /isCommonEarlyClose/);

const hookSource = read("hooks/use-visibility-auto-refresh.ts");
assert.match(hookSource, /document\.visibilityState !== "visible"/);
assert.match(hookSource, /document\.visibilityState === "visible"\) void run\("visible"\)/, "becoming visible must refresh immediately");
assert.match(hookSource, /clearTimeout\(timeout\)/);
assert.match(hookSource, /removeEventListener\("visibilitychange"/);
assert.match(hookSource, /\[intervalMs, refreshKey\]/, "ticker/key changes must clean and replace the refresh lifecycle");
assert.match(hookSource, /refreshRef\.current = refresh/, "callback identity changes must update a ref without rebuilding the timer");
assert.match(hookSource, /lastLifecycleKeyRef\.current !== lifecycleKey/, "identical semantic keys must not trigger another immediate refresh");
assert.match(hookSource, /runningRef\.current\?\.key === lifecycleKey/, "in-flight state must survive effect replay");
assert.doesNotMatch(hookSource, /\[intervalMs, refreshKey, refresh\]|\[refresh, intervalMs, refreshKey\]/, "callback identity must not be a lifecycle dependency");

const marketPanelSource = read("components/market-context/market-context-panel.tsx");
const stockQuoteSource = read("components/stock-detail/stock-detail-quote-summary.tsx");
const stockDetailPageSource = read("components/stock-detail/stock-detail-page.tsx");
assert.match(marketPanelSource, /MARKET_CONTEXT_AUTO_REFRESH_MS/);
assert.match(stockQuoteSource, /STOCK_DETAIL_AUTO_REFRESH_MS/);
assert.match(marketPanelSource, /mergeMarketContextSnapshots/, "partial refresh failures must preserve successful Market Context quotes");
assert.match(stockQuoteSource, /quoteRef\.current\?\.status === "available" && nextQuote\.status !== "available"/, "Stock Detail failures must preserve the last successful quote");
assert.match(stockDetailPageSource, /key=\{`quote-\$\{selectedTicker\}`\}/u);

const marketRouteSource = read("app/api/market-context/route.ts");
const stockRouteSource = read("app/api/stock-detail/quote/route.ts");
const watchlistRouteSource = read("app/api/watchlist/quotes/route.ts");
assert.match(marketRouteSource, /searchParams\.get\("refresh"\) === "true"/);
assert.match(stockRouteSource, /getStockDetailQuote/);
assert.match(stockRouteSource, /supabase\.auth\.getUser\(\)/);
assert.match(watchlistRouteSource, /export async function POST/);
assert.match(watchlistRouteSource, /supabase\.auth\.getUser\(\)/);
assert.match(watchlistRouteSource, /getWatchlistQuotes/);

const sharedFinnhubSource = read("lib/live-quotes/finnhub.ts");
const stockServiceSource = read("lib/stock-detail/quote-service.ts");
const watchlistQuoteServiceSource = read("lib/watchlist/quote-service.ts");
assert.match(sharedFinnhubSource, /import "server-only"/);
assert.match(sharedFinnhubSource, /process\.env\.FINNHUB_API_KEY/);
assert.match(sharedFinnhubSource, /pendingQuotes/);
assert.doesNotMatch(sharedFinnhubSource, /NEXT_PUBLIC_/);
assert.match(stockServiceSource, /fetchFinnhubLiveQuote/);
assert.doesNotMatch(stockServiceSource, /fmp|financialmodelingprep/i, "Stock Detail must keep Finnhub as its only quote provider");
assert.match(watchlistQuoteServiceSource, /MAX_WATCHLIST_QUOTE_BATCH/);
assert.match(watchlistQuoteServiceSource, /value\.length > MAX_WATCHLIST_QUOTE_BATCH/, "batch input must enforce a hard symbol limit");
assert.match(watchlistQuoteServiceSource, /WATCHLIST_QUOTE_CONCURRENCY/);
assert.match(watchlistQuoteServiceSource, /Math\.min\(concurrency, values\.length\)/, "provider fan-out must use bounded workers");
assert.match(watchlistQuoteServiceSource, /safelyFetchQuote/);
assert.match(watchlistQuoteServiceSource, /catch[\s\S]*unavailableLiveQuote\(ticker, "provider_error"\)/, "one provider failure must become a partial result");
assert.match(watchlistQuoteServiceSource, /fetchFinnhubLiveQuote\(ticker, false\)/, "Watchlist must reuse the shared symbol cache path");
assert.doesNotMatch(watchlistQuoteServiceSource, /\.from\(["']|\.insert\(|\.update\(|openai|premarket-ai|TradingView/i);

function sourceFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory() && ["node_modules", ".next", ".git"].includes(entry.name)) return [];
    const path = join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : /\.(?:ts|tsx)$/.test(entry.name) ? [path] : [];
  });
}
const appSources = sourceFiles(root)
  .map((path) => readFileSync(path, "utf8"))
  .join("\n");
assert.doesNotMatch(appSources, /NEXT_PUBLIC_FINNHUB_API_KEY|NEXT_PUBLIC_FMP_API_KEY/);
assert.doesNotMatch(stockQuoteSource, /openai|premarket-ai|ai-news|supabase|TradingView/i);
const formalSourceFiles = ["app", "lib", "components", "hooks", "types"]
  .flatMap((directory) => sourceFiles(join(root, directory)));
for (const path of formalSourceFiles) {
  const source = readFileSync(path, "utf8");
  assert.doesNotMatch(
    source,
    /(?:from\s+|import\s*)["'][^"']+\.ts["']/,
    `${path} must not use a .ts import suffix`,
  );
}
assert.doesNotMatch(read("tsconfig.json"), /allowImportingTsExtensions/);

assert.equal(existsSync(join(root, "app/api/stock-detail/candles/route.ts")), false);
assert.equal(existsSync(join(root, "supabase/migrations/20260811_realtime_quotes.sql")), false);
const watchlistSources = [
  read("components/watchlist/watchlist-page.tsx"),
  read("components/watchlist/watchlist-table.tsx"),
  read("lib/watchlist-supabase.ts"),
].join("\n");
const watchlistPageSource = read("components/watchlist/watchlist-page.tsx");
const watchlistTableSource = read("components/watchlist/watchlist-table.tsx");
const visibleTickersSource = read("hooks/use-visible-tickers.ts");
const watchlistQuoteClientSource = read("lib/watchlist/quote-client.ts");
assert.match(watchlistPageSource, /quotesByTicker/);
assert.match(watchlistPageSource, /item\.active && visible\.has\(item\.ticker\)/, "inactive or non-visible tickers must not auto-refresh");
assert.match(watchlistPageSource, /slice\(0, MAX_WATCHLIST_QUOTE_BATCH\)/, "the client must never send the whole Watchlist");
assert.match(watchlistPageSource, /useVisibilityAutoRefresh[\s\S]*WATCHLIST_AUTO_REFRESH_MS/);
assert.match(watchlistPageSource, /mergeWatchlistQuoteResults/);
assert.match(watchlistPageSource, /autoRefreshTickers\.join\("\|"\)/, "Watchlist refresh must use a canonical semantic ticker key");
assert.match(watchlistPageSource, /quoteRequestKeyRef\.current === autoRefreshKey[\s\S]*return;/, "an identical in-flight key must not issue or abort another request");
assert.match(watchlistPageSource, /quoteRequestKeyRef\.current !== autoRefreshKey[\s\S]*\.abort\(\)/, "ticker-change aborts must require a genuinely different key");
assert.match(watchlistPageSource, /\}, \[autoRefreshKey\]\);/, "ticker array reference changes must not recreate the request callback");
assert.match(watchlistTableSource, /observeTicker\(item\.ticker, "desktop"\)/);
assert.match(watchlistTableSource, /observeTicker\(item\.ticker, "mobile"\)/);
assert.match(watchlistTableSource, /StockTickerLink/);
assert.match(watchlistTableSource, /<StockTickerLink\b[^>]*\/>/u, "ticker navigation must remain a self-closing link without nested controls");
assert.match(visibleTickersSource, /new IntersectionObserver/);
assert.match(visibleTickersSource, /threshold: 0\.1/);
assert.match(visibleTickersSource, /rootMargin: "200px 0px"/);
assert.match(visibleTickersSource, /canonicalKey === lastPublishedKeyRef\.current/, "identical observer output must not propagate a new visible value");
assert.doesNotMatch(visibleTickersSource, /setInterval/);
assert.match(watchlistQuoteClientSource, /fetch\("\/api\/watchlist\/quotes"/);
assert.doesNotMatch(watchlistQuoteClientSource, /finnhub\.io|FINNHUB_API_KEY/);
assert.doesNotMatch(watchlistSources, /api\/stock-detail\/quote/i, "Watchlist must use its bounded batch route, not per-row Stock Detail calls");

for (const dictionary of [read("i18n/dictionaries/en-US.ts"), read("i18n/dictionaries/zh-CN.ts")]) {
  for (const key of [
    "autoRefresh",
    "updatedJustNow",
    "updatedSecondsAgo",
    "stale",
    "refreshFailed",
    "lastMarketUpdate",
    "unavailable",
  ]) assert.match(dictionary, new RegExp(`"liveQuotes\\.${key}"`));
  for (const key of ["price", "change", "quote"]) {
    assert.match(dictionary, new RegExp(`"watchlist\\.table\\.${key}"`));
  }
  assert.match(dictionary, /"watchlist\.quotes\.refreshing"/);
}

const tradingViewSource = read("components/stock-detail/stock-detail-chart.tsx");
assert.doesNotMatch(tradingViewSource, /requestStockDetailQuote|fetchFinnhubLiveQuote|providerTimestamp/);

console.log("Live quote auto-refresh self-check passed.");

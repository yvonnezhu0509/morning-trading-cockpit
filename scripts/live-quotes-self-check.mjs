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
} from "../lib/live-quotes/constants.ts";
import { isLiveQuoteStale, isUsRegularMarketSession } from "../lib/live-quotes/freshness.ts";
import { liveQuoteFromFinnhubPayload, parseFinnhubQuote } from "../lib/live-quotes/validation.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(join(root, path), "utf8");

assert.equal(MARKET_CONTEXT_AUTO_REFRESH_MS, 20_000);
assert.equal(STOCK_DETAIL_AUTO_REFRESH_MS, 10_000);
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

const marketOpen = new Date("2026-08-11T14:00:00.000Z");
const marketClosed = new Date("2026-08-11T22:00:00.000Z");
assert.equal(isUsRegularMarketSession(marketOpen), true);
assert.equal(isUsRegularMarketSession(marketClosed), false);
assert.equal(isUsRegularMarketSession(new Date("2026-12-25T15:00:00.000Z")), false, "market holidays must count as closed sessions");
assert.equal(isUsRegularMarketSession(new Date("2026-11-27T19:00:00.000Z")), false, "common 1pm ET early closes must count as closed sessions");
assert.equal(isLiveQuoteStale("2026-08-11T13:57:59.000Z", marketOpen), true);
assert.equal(isLiveQuoteStale("2026-08-11T20:00:00.000Z", marketClosed), false, "a closed market must not become stale just because prices stop moving");
assert.equal(isLiveQuoteStale("2026-08-01T20:00:00.000Z", marketClosed), true, "obviously old closed-market data must be stale");

const hookSource = read("hooks/use-visibility-auto-refresh.ts");
assert.match(hookSource, /document\.visibilityState !== "visible"/);
assert.match(hookSource, /document\.visibilityState === "visible"\) void run\(\)/, "becoming visible must refresh immediately");
assert.match(hookSource, /clearTimeout\(timeout\)/);
assert.match(hookSource, /removeEventListener\("visibilitychange"/);
assert.match(hookSource, /\[intervalMs, refreshKey\]/, "ticker/key changes must clean and replace the refresh lifecycle");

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
assert.match(marketRouteSource, /searchParams\.get\("refresh"\) === "true"/);
assert.match(stockRouteSource, /getStockDetailQuote/);
assert.match(stockRouteSource, /supabase\.auth\.getUser\(\)/);

const sharedFinnhubSource = read("lib/live-quotes/finnhub.ts");
const stockServiceSource = read("lib/stock-detail/quote-service.ts");
assert.match(sharedFinnhubSource, /import "server-only"/);
assert.match(sharedFinnhubSource, /process\.env\.FINNHUB_API_KEY/);
assert.match(sharedFinnhubSource, /pendingQuotes/);
assert.doesNotMatch(sharedFinnhubSource, /NEXT_PUBLIC_/);
assert.match(stockServiceSource, /fetchFinnhubLiveQuote/);
assert.doesNotMatch(stockServiceSource, /fmp|financialmodelingprep/i, "Stock Detail must keep Finnhub as its only quote provider");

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

assert.equal(existsSync(join(root, "app/api/stock-detail/candles/route.ts")), false);
assert.equal(existsSync(join(root, "supabase/migrations/20260811_realtime_quotes.sql")), false);
const watchlistSources = [
  read("components/watchlist/watchlist-page.tsx"),
  read("components/watchlist/watchlist-table.tsx"),
  read("lib/watchlist-supabase.ts"),
].join("\n");
assert.doesNotMatch(watchlistSources, /useVisibilityAutoRefresh|LIVE_QUOTE|api\/stock-detail\/quote/i, "Watchlist bulk real-time refresh must remain out of v1");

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
}

const tradingViewSource = read("components/stock-detail/stock-detail-chart.tsx");
assert.doesNotMatch(tradingViewSource, /requestStockDetailQuote|fetchFinnhubLiveQuote|providerTimestamp/);

console.log("Live quote auto-refresh self-check passed.");

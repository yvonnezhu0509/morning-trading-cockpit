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
import {
  CoordinatedRefreshCadence,
  KeyedRefreshCadence,
} from "../hooks/use-visibility-auto-refresh.ts";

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

const settlePromises = async () => {
  for (let index = 0; index < 8; index += 1) {
    await Promise.resolve();
  }
};

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

class FakeClock {
  nowMs = 0;
  nextTimerId = 1;
  timers = new Map();

  now = () => this.nowMs;

  setTimeout = (callback, delayMs) => {
    const timerId = this.nextTimerId++;
    this.timers.set(timerId, {
      callback,
      dueAt: this.nowMs + Math.max(0, delayMs),
    });
    return timerId;
  };

  clearTimeout = (timerId) => {
    this.timers.delete(timerId);
  };

  async advanceTo(targetMs) {
    assert.ok(targetMs >= this.nowMs, "fake clock cannot move backwards");
    while (true) {
      const next = [...this.timers.entries()]
        .filter(([, timer]) => timer.dueAt <= targetMs)
        .toSorted((left, right) => left[1].dueAt - right[1].dueAt)[0];
      if (!next) break;
      const [timerId, timer] = next;
      this.timers.delete(timerId);
      this.nowMs = timer.dueAt;
      timer.callback();
      await settlePromises();
    }
    this.nowMs = targetMs;
    await settlePromises();
  }
}

function createCadenceScenario(refresh = async () => {}) {
  const clock = new FakeClock();
  const invocations = [];
  const cadence = new KeyedRefreshCadence(
    WATCHLIST_AUTO_REFRESH_MS,
    async (key, reason) => {
      invocations.push({ key, reason, at: clock.now() });
      await refresh(key, reason);
    },
    clock,
  );
  cadence.activate(true);
  return { cadence, clock, invocations };
}

function createCoordinatedScenario(refresh = async () => {}, intervalMs = 10_000) {
  const clock = new FakeClock();
  const invocations = [];
  const cadence = new CoordinatedRefreshCadence(
    intervalMs,
    async (force, reason) => {
      invocations.push({ force, reason, at: clock.now() });
      await refresh(force, reason);
    },
    clock,
  );
  cadence.activate(true);
  return { cadence, clock, invocations };
}

{
  const { cadence, clock, invocations } = createCadenceScenario();
  cadence.setKey("K");
  await settlePromises();
  cadence.setKey("K");
  cadence.deactivate();
  cadence.activate(true);
  cadence.setKey("K");
  await settlePromises();
  assert.deepEqual(invocations.map(({ key, at }) => [key, at]), [["K", 0]], "K → K and effect replay must not restart its cadence");
  await clock.advanceTo(30_000);
  await clock.advanceTo(60_000);
  assert.deepEqual(invocations.map(({ key, at }) => [key, at]), [["K", 0], ["K", 30_000], ["K", 60_000]], "a stable key must refresh once per cadence");
}

{
  const { cadence, clock, invocations } = createCadenceScenario();
  cadence.setKey("K");
  await settlePromises();
  await clock.advanceTo(10_000);
  cadence.setKey("");
  await clock.advanceTo(15_000);
  cadence.setKey("K");
  await settlePromises();
  assert.equal(invocations.length, 1, "K → empty → K before due must not refresh immediately");
  await clock.advanceTo(30_000);
  assert.deepEqual(invocations.map(({ key, at }) => [key, at]), [["K", 0], ["K", 30_000]], "transient empty state must preserve K's original due time");
}

{
  const { cadence, clock, invocations } = createCadenceScenario();
  cadence.setKey("K");
  await settlePromises();
  await clock.advanceTo(10_000);
  cadence.setKey("");
  await clock.advanceTo(30_001);
  cadence.setKey("K");
  await settlePromises();
  assert.deepEqual(invocations.map(({ key, at }) => [key, at]), [["K", 0], ["K", 30_001]], "K returning after its due time may refresh immediately");
}

{
  const { cadence, clock, invocations } = createCadenceScenario();
  cadence.setKey("K");
  await settlePromises();
  await clock.advanceTo(5_000);
  cadence.setKey("L");
  await settlePromises();
  assert.deepEqual(invocations.map(({ key, at }) => [key, at]), [["K", 0], ["L", 5_000]], "a genuinely new non-empty key must refresh immediately");
}

{
  const { cadence, clock, invocations } = createCadenceScenario();
  cadence.setKey("K");
  await settlePromises();
  await clock.advanceTo(5_000);
  cadence.setVisible(false);
  await clock.advanceTo(10_000);
  cadence.setVisible(true);
  await settlePromises();
  assert.deepEqual(invocations.map(({ key, at }) => [key, at]), [["K", 0], ["K", 10_000]], "hidden → visible must force an immediate refresh");
  await clock.advanceTo(40_000);
  assert.deepEqual(invocations.map(({ key, at }) => [key, at]), [["K", 0], ["K", 10_000], ["K", 40_000]], "visible refresh must restart K's cadence");
}

{
  const { cadence, clock, invocations } = createCadenceScenario();
  cadence.setKey("K");
  await settlePromises();
  await clock.advanceTo(29_999);
  cadence.setKey("L");
  await settlePromises();
  await clock.advanceTo(30_000);
  assert.deepEqual(invocations.map(({ key, at }) => [key, at]), [["K", 0], ["L", 29_999]], "a key transition next to K's due time must clear K's old timer");
}

{
  const pending = [];
  const { cadence, clock, invocations } = createCadenceScenario(() => new Promise((resolve) => pending.push(resolve)));
  cadence.setKey("K");
  await settlePromises();
  await clock.advanceTo(5_000);
  cadence.setKey("");
  await clock.advanceTo(10_000);
  cadence.setKey("K");
  await clock.advanceTo(30_000);
  assert.equal(invocations.length, 1, "same-key request already in flight must not be duplicated at due time");
  await clock.advanceTo(35_000);
  pending.shift()();
  await settlePromises();
  assert.deepEqual(invocations.map(({ key, at }) => [key, at]), [["K", 0], ["K", 35_000]], "an overdue in-flight key must refresh once when the prior request settles");
  pending.shift()();
  await settlePromises();
}

{
  const { cadence, clock, invocations } = createCoordinatedScenario();
  await settlePromises();
  cadence.deactivate();
  cadence.activate(true);
  await settlePromises();
  assert.deepEqual(
    invocations.map(({ reason, at }) => [reason, at]),
    [["lifecycle", 0]],
    "Strict Mode effect replay must reuse the same coordinated lifecycle",
  );
  await clock.advanceTo(10_000);
  await clock.advanceTo(20_000);
  assert.deepEqual(
    invocations.map(({ reason, at }) => [reason, at]),
    [["lifecycle", 0], ["interval", 10_000], ["interval", 20_000]],
    "a stable resource must keep one automatic cadence",
  );
}

{
  const clock = new FakeClock();
  const invocations = [];
  const cadence = new CoordinatedRefreshCadence(
    10_000,
    async (_force, reason) => {
      invocations.push({ reason, at: clock.now() });
    },
    clock,
  );
  cadence.activate(false);
  await settlePromises();
  assert.equal(invocations.length, 0, "a resource mounted hidden must stay paused");
  cadence.setVisible(true);
  await settlePromises();
  cadence.deactivate();
  cadence.activate(true);
  await settlePromises();
  assert.deepEqual(
    invocations,
    [{ reason: "visible", at: 0 }],
    "first visibility restore must initialize one lifecycle without replay duplication",
  );
}

{
  const { cadence, clock, invocations } = createCoordinatedScenario();
  await settlePromises();
  await clock.advanceTo(5_000);
  await cadence.requestRefresh(true);
  await settlePromises();
  await clock.advanceTo(10_000);
  assert.equal(invocations.length, 2, "manual refresh must clear the old automatic deadline");
  await clock.advanceTo(15_000);
  assert.deepEqual(
    invocations.map(({ force, reason, at }) => [force, reason, at]),
    [
      [false, "lifecycle", 0],
      [true, "manual", 5_000],
      [false, "interval", 15_000],
    ],
    "manual refresh must restart cadence from its completion",
  );
}

{
  const pending = [];
  let activeRequests = 0;
  let maximumActiveRequests = 0;
  const { cadence, invocations } = createCoordinatedScenario(async () => {
    activeRequests += 1;
    maximumActiveRequests = Math.max(maximumActiveRequests, activeRequests);
    const gate = deferred();
    pending.push(gate);
    await gate.promise;
    activeRequests -= 1;
  });
  await settlePromises();

  void cadence.requestRefresh(true);
  void cadence.requestRefresh(true);
  void cadence.requestRefresh(true);
  assert.equal(invocations.length, 1, "manual clicks must not restart an in-flight request");

  pending.shift().resolve();
  await settlePromises();
  assert.deepEqual(
    invocations.map(({ force, reason }) => [force, reason]),
    [[false, "lifecycle"], [true, "manual"]],
    "one force request must follow an in-flight non-force request",
  );

  void cadence.requestRefresh(true);
  void cadence.requestRefresh(true);
  assert.equal(invocations.length, 2, "repeated force clicks must join the running force request");
  pending.shift().resolve();
  await settlePromises();
  assert.equal(maximumActiveRequests, 1, "coordinated refreshes must never overlap");
}

{
  const pending = [];
  let activeRequests = 0;
  let maximumActiveRequests = 0;
  const { cadence, clock, invocations } = createCoordinatedScenario(async () => {
    if (invocations.length === 1) return;
    activeRequests += 1;
    maximumActiveRequests = Math.max(maximumActiveRequests, activeRequests);
    const gate = deferred();
    pending.push(gate);
    await gate.promise;
    activeRequests -= 1;
  });
  await settlePromises();
  await clock.advanceTo(10_000);
  assert.equal(invocations.length, 2);

  void cadence.requestRefresh(true);
  void cadence.requestRefresh(true);
  assert.equal(invocations.length, 2, "timer + manual overlap must keep one active request");
  pending.shift().resolve();
  await settlePromises();
  assert.deepEqual(
    invocations.map(({ force, reason }) => [force, reason]),
    [[false, "lifecycle"], [false, "interval"], [true, "manual"]],
    "timer + manual overlap must queue exactly one force follow-up",
  );
  assert.equal(maximumActiveRequests, 1);
  pending.shift().resolve();
  await settlePromises();
}

{
  const pending = [];
  const { cadence, clock, invocations } = createCoordinatedScenario(async () => {
    if (invocations.length === 1) return;
    const gate = deferred();
    pending.push(gate);
    await gate.promise;
  });
  await settlePromises();
  await clock.advanceTo(5_000);
  void cadence.requestRefresh(true);
  await settlePromises();
  cadence.setVisible(false);
  cadence.setVisible(true);
  await settlePromises();
  assert.equal(
    invocations.length,
    2,
    "visibility restore must join a running force refresh instead of racing it",
  );
  pending.shift().resolve();
  await settlePromises();
  await clock.advanceTo(15_000);
  assert.deepEqual(
    invocations.map(({ force, reason, at }) => [force, reason, at]),
    [
      [false, "lifecycle", 0],
      [true, "manual", 5_000],
      [false, "interval", 15_000],
    ],
    "visibility/manual coordination must preserve cadence from the completed manual refresh",
  );
}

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
assert.match(hookSource, /export class CoordinatedRefreshCadence/);
assert.match(hookSource, /cadence\.setVisible\(document\.visibilityState === "visible"\)/, "becoming visible must refresh through the shared cadence");
assert.match(hookSource, /this\.nextDueAt = this\.clock\.now\(\) \+ this\.intervalMs/, "completed refreshes must reset the automatic deadline");
assert.match(hookSource, /if \(force && !this\.running\.force\)/, "a force request behind non-force work must be queued");
assert.match(hookSource, /this\.pending = \{ reason: "manual", force: true \}/, "only one queued force request must be retained");
assert.match(hookSource, /removeEventListener\("visibilitychange"/);
assert.match(hookSource, /keyedCadenceRef\.current\?\.setKey\(refreshKey\)/, "key changes must update the keyed cadence scheduler");
assert.match(hookSource, /refreshRef\.current = refresh/, "callback identity changes must update a ref without rebuilding the timer");
assert.doesNotMatch(hookSource, /\[intervalMs,\s*preserveKeyCadence,\s*refreshKey,\s*refresh\]|\[refresh,\s*intervalMs/, "callback identity must not be a lifecycle dependency");

const marketPanelSource = read("components/market-context/market-context-panel.tsx");
const marketSnapshotHookSource = read("hooks/use-market-context-snapshot.ts");
const stockQuoteSource = read("components/stock-detail/stock-detail-quote-summary.tsx");
const stockDetailPageSource = read("components/stock-detail/stock-detail-page.tsx");
assert.match(marketSnapshotHookSource, /MARKET_CONTEXT_AUTO_REFRESH_MS/);
assert.match(stockQuoteSource, /STOCK_DETAIL_AUTO_REFRESH_MS/);
assert.match(marketSnapshotHookSource, /refresh: refreshNow/, "Market Context manual and retry refreshes must use the shared lifecycle");
assert.match(stockQuoteSource, /onRefresh=\{\(\) => void refreshNow\(true\)\}/, "Stock Detail manual refresh must use the shared lifecycle");
assert.match(marketSnapshotHookSource, /mergeMarketContextSnapshots/, "partial refresh failures must preserve successful Market Context quotes");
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
assert.match(watchlistPageSource, /if \(!autoRefreshKey\) return;/, "an empty observer key must not abort or issue a request");
assert.match(watchlistPageSource, /preserveKeyCadence: true/, "Watchlist must opt in to keyed cadence memory");
assert.doesNotMatch(marketPanelSource, /preserveKeyCadence/, "Market Context refresh semantics must remain unchanged");
assert.doesNotMatch(stockQuoteSource, /preserveKeyCadence/, "Stock Detail refresh semantics must remain unchanged");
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

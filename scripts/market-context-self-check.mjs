import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MARKET_CONTEXT_SUCCESS_TTL_MS, MarketContextSnapshotCache } from "../lib/market-context/cache.ts";
import { MARKET_CONTEXT_UNIVERSE } from "../lib/market-context/constants.ts";
import { formatMarketContextValue } from "../lib/market-context/format.ts";
import {
  availableMarketContextQuote,
  createMarketContextSnapshot,
  isWholeMarketContextProviderFailure,
  parseFinnhubQuote,
  unavailableMarketContextQuote,
} from "../lib/market-context/validation.ts";

const bySymbol = new Map(MARKET_CONTEXT_UNIVERSE.map((asset) => [asset.displaySymbol, asset]));
for (const symbol of ["VIX", "NDX", "SPX", "SPY", "VOO", "QQQ", "IWM", "SMH"]) {
  assert.equal(bySymbol.has(symbol), true, `default universe must include ${symbol}`);
}
for (const symbol of ["SPX", "NDX", "VIX"]) assert.equal(bySymbol.get(symbol).assetType, "index");
for (const symbol of ["SPY", "VOO", "QQQ", "IWM", "SMH"]) assert.equal(bySymbol.get(symbol).assetType, "etf");
assert.equal(bySymbol.get("VIX").role, "volatility");
assert.equal(bySymbol.get("SMH").role, "semiconductors");
assert.equal(bySymbol.get("SPX").providerSymbol, "^GSPC");
assert.equal(bySymbol.get("NDX").providerSymbol, "^NDX");
assert.equal(bySymbol.get("VIX").providerSymbol, "^VIX");
assert.notEqual(bySymbol.get("SPX").displaySymbol, bySymbol.get("SPX").providerSymbol, "display and provider symbols must remain separate");
assert.equal(bySymbol.get("SPX").quoteCapability, "experimental");
assert.equal(bySymbol.get("SPY").quoteCapability, "supported");

assert.equal(parseFinnhubQuote(null), null);
assert.equal(parseFinnhubQuote({ c: 0, d: 0, dp: 0, h: 0, l: 0, o: 0, pc: 0 }), null, "all-zero quote must be unavailable");
assert.equal(parseFinnhubQuote({ c: -1, d: 0, dp: 0, h: 1, l: 1, o: 1, pc: 1 }), null, "non-positive current value must be unavailable");
assert.equal(parseFinnhubQuote({ c: 100, d: 0, dp: 0, h: 0, l: 0, o: 0, pc: 0 }), null, "quote without a previous close must be unavailable");
assert.equal(parseFinnhubQuote({ c: 100, d: "1", dp: 1, h: 101, l: 99, o: 100, pc: 99 }), null, "invalid response shape must be unavailable");
const parsed = parseFinnhubQuote({ c: 100, d: 1, dp: 1.01, h: 102, l: 98, o: 99, pc: 99 });
assert.ok(parsed);

const fetchedAt = "2026-08-10T12:00:00.000Z";
const available = availableMarketContextQuote(bySymbol.get("SPY"), parsed, fetchedAt);
const unavailable = unavailableMarketContextQuote(bySymbol.get("VIX"), "unavailable");
const providerError = unavailableMarketContextQuote(bySymbol.get("NDX"), "provider_error");
const partialSnapshot = createMarketContextSnapshot([available, unavailable, providerError], fetchedAt);
assert.equal(partialSnapshot.assets.length, 3, "partial unavailable assets must not prevent snapshot creation");
assert.equal(isWholeMarketContextProviderFailure(partialSnapshot.assets), false);
assert.equal(isWholeMarketContextProviderFailure([providerError]), true);

assert.equal(MARKET_CONTEXT_SUCCESS_TTL_MS, 60_000);
const cache = new MarketContextSnapshotCache();
cache.set(partialSnapshot, 1_000);
assert.equal(cache.get(60_999, false), partialSnapshot, "snapshot must be reused inside 60-second TTL");
assert.equal(cache.get(61_000, false), null, "snapshot must expire after 60 seconds");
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
assert.match(finnhubSource, /process\.env\.FINNHUB_API_KEY/);
assert.doesNotMatch(finnhubSource, /NEXT_PUBLIC_/);
assert.match(finnhubSource, /X-Finnhub-Token/);
const serviceSource = readFileSync(new URL("../lib/market-context/service.ts", import.meta.url), "utf8");
assert.doesNotMatch(serviceSource, /watchlist_items|premarket_plans|premarket_plan_items|\.from\(["']|\.insert\(|\.update\(/i, "Market Context must not write Watchlist or Premarket Plan data");
assert.doesNotMatch(serviceSource, /premarket-ai|input-hash|prompt/i, "Market Context must not enter Premarket AI context in this phase");
const routeSource = readFileSync(new URL("../app/api/market-context/route.ts", import.meta.url), "utf8");
assert.match(routeSource, /supabase\.auth\.getUser\(\)/);
assert.doesNotMatch(routeSource, /error\.message|error\.stack|String\(error\)/, "API must not expose raw provider errors");
assert.match(routeSource, /searchParams\.get\("refresh"\) === "true"/);
const clientSource = readFileSync(new URL("../lib/market-context/client.ts", import.meta.url), "utf8");
assert.match(clientSource, /method:\s*"GET"/);
assert.doesNotMatch(clientSource, /watchlist|premarket|method:\s*"POST"|\.insert\(|\.update\(/i);
const todaySource = readFileSync(new URL("../components/today/today-page.tsx", import.meta.url), "utf8");
assert.ok(todaySource.indexOf("<MarketContextPanel") < todaySource.indexOf("<NewsScanPanel"), "Today must show Market Context before news modules");
const premarketPageSource = readFileSync(new URL("../components/premarket/premarket-plan-page.tsx", import.meta.url), "utf8");
assert.ok(premarketPageSource.indexOf("<MarketContextPanel") < premarketPageSource.indexOf("<PremarketPlanOverview\n"), "Premarket Plan must show Market Context before the editable overview");
const premarketAiContextSource = readFileSync(new URL("../lib/premarket-ai/context.ts", import.meta.url), "utf8");
assert.doesNotMatch(premarketAiContextSource, /market-context|MarketContext/, "Market Context must not enter the Premarket AI context in this phase");

console.log("Market Context pure-function self-check passed.");

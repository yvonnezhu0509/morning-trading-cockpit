import type {
  MarketContextAssetDefinition,
  MarketContextProvider,
  MarketContextQuote,
  MarketContextSnapshot,
} from "@/types/market-context";
import { parseFinnhubQuoteValue } from "../live-quotes/finnhub-parser.mjs";
import type { FinnhubQuotePayload } from "../live-quotes/validation";
import type { LiveQuote } from "@/types/live-quote";

export type ParsedFmpQuote = {
  quote: FinnhubQuotePayload;
  providerTimestamp: string | null;
};
export type FmpQuoteParseResult =
  | { ok: true; value: ParsedFmpQuote }
  | { ok: false; status: "unavailable" | "provider_error" };

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function parseFinnhubQuote(value: unknown): FinnhubQuotePayload | null {
  return parseFinnhubQuoteValue(value) as FinnhubQuotePayload | null;
}

function validIsoTimestamp(value: string): boolean {
  return !Number.isNaN(Date.parse(value));
}

function hasProviderErrorText(value: unknown): boolean {
  const strings = typeof value === "string"
    ? [value]
    : value && typeof value === "object" && !Array.isArray(value)
      ? Object.values(value as Record<string, unknown>).filter((item): item is string => typeof item === "string")
      : [];
  return strings.some((item) => /premium|subscription|upgrade|error|invalid api key/i.test(item));
}

export function parseFmpQuote(
  value: unknown,
  fallbackFetchedAt: string,
  expectedSymbol?: string,
): FmpQuoteParseResult {
  if (hasProviderErrorText(value)) return { ok: false, status: "provider_error" };
  if (!Array.isArray(value)) return { ok: false, status: "provider_error" };
  if (value.length === 0) return { ok: false, status: "unavailable" };
  const first = value[0];
  if (!first || typeof first !== "object" || Array.isArray(first)) {
    return { ok: false, status: "provider_error" };
  }
  const record = first as Record<string, unknown>;
  if (
    typeof record.symbol !== "string" || !record.symbol.trim() ||
    (expectedSymbol && record.symbol.trim().toUpperCase() !== expectedSymbol.trim().toUpperCase())
  ) return { ok: false, status: "provider_error" };

  const quote = parseFinnhubQuote({
    c: record.price,
    d: record.change,
    dp: record.changePercentage,
    h: record.dayHigh,
    l: record.dayLow,
    o: record.open,
    pc: record.previousClose,
  });
  if (!quote) return { ok: false, status: "unavailable" };

  let timestampValue: string | null = null;
  if (record.timestamp !== undefined && record.timestamp !== null) {
    if (!finiteNumber(record.timestamp) || record.timestamp <= 0) {
      return { ok: false, status: "provider_error" };
    }
    const timestamp = new Date(record.timestamp * 1000);
    if (Number.isNaN(timestamp.getTime())) return { ok: false, status: "provider_error" };
    timestampValue = timestamp.toISOString();
  }
  if (!validIsoTimestamp(fallbackFetchedAt)) return { ok: false, status: "provider_error" };
  return { ok: true, value: { quote, providerTimestamp: timestampValue } };
}

function emptyValues() {
  return {
    current: null,
    change: null,
    changePercent: null,
    open: null,
    high: null,
    low: null,
    previousClose: null,
  } as const;
}

function quoteDefinition(
  asset: MarketContextAssetDefinition,
  provider: MarketContextProvider,
): Omit<
  MarketContextAssetDefinition,
  "id" | "provider" | "tradingViewSymbol" | "tradingViewUrl"
> & {
  assetId: string;
  provider: MarketContextProvider;
} {
  return {
    assetId: asset.id,
    provider,
    displaySymbol: asset.displaySymbol,
    displayName: asset.displayName,
    assetType: asset.assetType,
    role: asset.role,
    providerSymbol: asset.providerSymbol,
    quoteCapability: asset.quoteCapability,
  };
}

export function unavailableMarketContextQuote(
  asset: MarketContextAssetDefinition,
  status: "unavailable" | "provider_error",
  provider: MarketContextProvider = asset.provider,
): MarketContextQuote {
  return {
    ...quoteDefinition(asset, provider),
    status,
    ...emptyValues(),
    providerTimestamp: null,
    fetchedAt: null,
  };
}

export function availableMarketContextQuote(
  asset: MarketContextAssetDefinition,
  quote: FinnhubQuotePayload,
  fetchedAt: string,
  provider: MarketContextProvider = asset.provider,
  providerTimestamp: string | null = null,
): MarketContextQuote {
  return {
    ...quoteDefinition(asset, provider),
    status: "available",
    current: quote.c,
    change: quote.d,
    changePercent: quote.dp,
    open: quote.o,
    high: quote.h,
    low: quote.l,
    previousClose: quote.pc,
    providerTimestamp,
    fetchedAt,
  };
}

export function marketContextQuoteFromLiveQuote(
  asset: MarketContextAssetDefinition,
  quote: LiveQuote,
): MarketContextQuote {
  if (
    quote.status !== "available" ||
    quote.price === null ||
    quote.change === null ||
    quote.changePercent === null ||
    quote.open === null ||
    quote.high === null ||
    quote.low === null ||
    quote.previousClose === null ||
    quote.fetchedAt === null
  ) {
    return unavailableMarketContextQuote(
      asset,
      quote.status === "provider_error" ? "provider_error" : "unavailable",
      quote.provider,
    );
  }
  return {
    ...quoteDefinition(asset, quote.provider),
    status: "available",
    current: quote.price,
    change: quote.change,
    changePercent: quote.changePercent,
    open: quote.open,
    high: quote.high,
    low: quote.low,
    previousClose: quote.previousClose,
    providerTimestamp: quote.providerTimestamp,
    fetchedAt: quote.fetchedAt,
  };
}

export function createMarketContextSnapshot(assets: MarketContextQuote[], asOf: string): MarketContextSnapshot {
  return { asOf, assets };
}

export function isWholeMarketContextProviderFailure(assets: readonly MarketContextQuote[]): boolean {
  return assets.length > 0 && assets.every((asset) => asset.status === "provider_error");
}

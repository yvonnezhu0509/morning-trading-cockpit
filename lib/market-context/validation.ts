import type {
  MarketContextAssetDefinition,
  MarketContextProvider,
  MarketContextQuote,
  MarketContextSnapshot,
} from "@/types/market-context";

type FinnhubQuotePayload = { c: number; d: number; dp: number; h: number; l: number; o: number; pc: number };
export type ParsedFmpQuote = {
  quote: FinnhubQuotePayload;
  fetchedAt: string;
};
export type FmpQuoteParseResult =
  | { ok: true; value: ParsedFmpQuote }
  | { ok: false; status: "unavailable" | "provider_error" };

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function parseFinnhubQuote(value: unknown): FinnhubQuotePayload | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const keys = ["c", "d", "dp", "h", "l", "o", "pc"] as const;
  if (!keys.every((key) => finiteNumber(record[key]))) return null;
  const quote = Object.fromEntries(keys.map((key) => [key, record[key]])) as FinnhubQuotePayload;
  if (quote.c <= 0 || quote.pc <= 0 || keys.every((key) => quote[key] === 0)) return null;
  if (quote.h < 0 || quote.l < 0 || quote.o < 0 || quote.pc < 0) return null;
  if (quote.h > 0 && quote.l > 0 && quote.h < quote.l) return null;
  return quote;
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

  let fetchedAt = fallbackFetchedAt;
  if (record.timestamp !== undefined && record.timestamp !== null) {
    if (!finiteNumber(record.timestamp) || record.timestamp <= 0) {
      return { ok: false, status: "provider_error" };
    }
    const timestamp = new Date(record.timestamp * 1000);
    if (Number.isNaN(timestamp.getTime())) return { ok: false, status: "provider_error" };
    fetchedAt = timestamp.toISOString();
  }
  if (!validIsoTimestamp(fetchedAt)) return { ok: false, status: "provider_error" };
  return { ok: true, value: { quote, fetchedAt } };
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
  return { ...quoteDefinition(asset, provider), status, ...emptyValues(), fetchedAt: null };
}

export function availableMarketContextQuote(
  asset: MarketContextAssetDefinition,
  quote: FinnhubQuotePayload,
  fetchedAt: string,
  provider: MarketContextProvider = asset.provider,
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
    fetchedAt,
  };
}

export function createMarketContextSnapshot(assets: MarketContextQuote[], asOf: string): MarketContextSnapshot {
  return { asOf, assets };
}

export function isWholeMarketContextProviderFailure(assets: readonly MarketContextQuote[]): boolean {
  return assets.length > 0 && assets.every((asset) => asset.status === "provider_error");
}

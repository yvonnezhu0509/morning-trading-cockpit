import { isAppErrorCode, type AppErrorCode } from "@/lib/app-errors";
import type {
  MarketContextAssetType,
  MarketContextProvider,
  MarketContextQuote,
  MarketContextQuoteCapability,
  MarketContextQuoteStatus,
  MarketContextRole,
  MarketContextSnapshot,
} from "@/types/market-context";

const assetTypes = new Set<MarketContextAssetType>(["index", "etf"]);
const roles = new Set<MarketContextRole>([
  "broad_market",
  "growth_tech",
  "volatility",
  "small_caps",
  "semiconductors",
  "software",
]);
const statuses = new Set<MarketContextQuoteStatus>(["available", "unavailable", "provider_error"]);
const capabilities = new Set<MarketContextQuoteCapability>(["supported", "experimental"]);
const providers = new Set<MarketContextProvider>(["finnhub", "fmp"]);
const errorCodes = new Set<AppErrorCode>([
  "UNAUTHORIZED",
  "MARKET_CONTEXT_NOT_CONFIGURED",
  "MARKET_CONTEXT_PROVIDER_FAILED",
  "MARKET_CONTEXT_FAILED",
]);

export class MarketContextClientError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "MarketContextClientError";
  }
}

export function mergeMarketContextSnapshots(
  previous: MarketContextSnapshot | undefined,
  next: MarketContextSnapshot,
): { snapshot: MarketContextSnapshot; hadRefreshFailure: boolean } {
  if (!previous) return { snapshot: next, hadRefreshFailure: false };
  const previousById = new Map(previous.assets.map((quote) => [quote.assetId, quote]));
  let hadRefreshFailure = false;
  const assets = next.assets.map((quote) => {
    const lastQuote = previousById.get(quote.assetId);
    if (quote.status === "available" || lastQuote?.status !== "available") return quote;
    hadRefreshFailure = true;
    return lastQuote;
  });
  return { snapshot: { ...next, assets }, hadRefreshFailure };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function nullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function validTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function mapQuote(value: unknown): MarketContextQuote | null {
  if (!isRecord(value)) return null;
  const numberKeys = ["current", "change", "changePercent", "open", "high", "low", "previousClose"] as const;
  if (
    typeof value.assetId !== "string" || !value.assetId ||
    typeof value.displaySymbol !== "string" || !value.displaySymbol ||
    typeof value.displayName !== "string" || !value.displayName ||
    typeof value.providerSymbol !== "string" || !value.providerSymbol ||
    typeof value.provider !== "string" || !providers.has(value.provider as MarketContextProvider) ||
    typeof value.assetType !== "string" || !assetTypes.has(value.assetType as MarketContextAssetType) ||
    typeof value.role !== "string" || !roles.has(value.role as MarketContextRole) ||
    typeof value.status !== "string" || !statuses.has(value.status as MarketContextQuoteStatus) ||
    typeof value.quoteCapability !== "string" || !capabilities.has(value.quoteCapability as MarketContextQuoteCapability) ||
    !numberKeys.every((key) => nullableNumber(value[key])) ||
    (value.providerTimestamp !== null && !validTimestamp(value.providerTimestamp)) ||
    (value.fetchedAt !== null && !validTimestamp(value.fetchedAt))
  ) return null;
  if (value.status === "available" && (numberKeys.some((key) => value[key] === null) || typeof value.fetchedAt !== "string")) return null;
  if (value.status !== "available" && numberKeys.some((key) => value[key] !== null)) return null;
  return value as unknown as MarketContextQuote;
}

function mapSnapshot(value: unknown): MarketContextSnapshot | null {
  if (!isRecord(value) || !validTimestamp(value.asOf) || !Array.isArray(value.assets) || value.assets.length === 0) return null;
  const assets = value.assets.map(mapQuote);
  return assets.every((asset): asset is MarketContextQuote => asset !== null)
    ? { asOf: value.asOf, assets }
    : null;
}

function errorCode(value: unknown): AppErrorCode {
  if (!isRecord(value) || !isAppErrorCode(value.code) || !errorCodes.has(value.code)) return "MARKET_CONTEXT_FAILED";
  return value.code;
}

export async function requestMarketContext(input: {
  refresh: boolean;
  signal: AbortSignal;
}): Promise<MarketContextSnapshot> {
  try {
    const response = await fetch(`/api/market-context${input.refresh ? "?refresh=true" : ""}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal: input.signal,
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new MarketContextClientError(errorCode(payload));
    if (!isRecord(payload) || payload.ok !== true) throw new MarketContextClientError("MARKET_CONTEXT_FAILED");
    const snapshot = mapSnapshot(payload.snapshot);
    if (!snapshot) throw new MarketContextClientError("MARKET_CONTEXT_FAILED");
    return snapshot;
  } catch (error) {
    if (error instanceof MarketContextClientError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new MarketContextClientError("NETWORK_ERROR");
  }
}

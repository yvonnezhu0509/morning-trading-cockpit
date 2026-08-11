import type { LiveQuote, LiveQuoteStatus, MarketDataProvider } from "@/types/live-quote";

const statuses = new Set<LiveQuoteStatus>(["available", "unavailable", "provider_error"]);
const providers = new Set<MarketDataProvider>(["finnhub", "fmp"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function nullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value));
}

function timestampOrNull(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && !Number.isNaN(Date.parse(value)));
}

export function parseLiveQuote(value: unknown): LiveQuote | null {
  if (!isRecord(value)) return null;
  const numberKeys = ["price", "change", "changePercent", "open", "high", "low", "previousClose"] as const;
  if (
    typeof value.symbol !== "string" || !value.symbol ||
    typeof value.provider !== "string" || !providers.has(value.provider as MarketDataProvider) ||
    typeof value.status !== "string" || !statuses.has(value.status as LiveQuoteStatus) ||
    !numberKeys.every((key) => nullableNumber(value[key])) ||
    !timestampOrNull(value.providerTimestamp) ||
    !timestampOrNull(value.fetchedAt)
  ) return null;
  if (
    value.status === "available" &&
    (numberKeys.some((key) => value[key] === null) || typeof value.fetchedAt !== "string")
  ) return null;
  if (
    value.status !== "available" &&
    (numberKeys.some((key) => value[key] !== null) || value.providerTimestamp !== null || value.fetchedAt !== null)
  ) return null;
  return value as unknown as LiveQuote;
}

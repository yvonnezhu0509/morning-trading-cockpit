import type { Locale } from "@/i18n/config";
import type { MarketContextAssetType } from "@/types/market-context";

const valueFormatters = new Map<string, Intl.NumberFormat>();
const decimalFormatters = new Map<Locale, Intl.NumberFormat>();

function valueFormatter(assetType: MarketContextAssetType, locale: Locale): Intl.NumberFormat {
  const key = `${locale}:${assetType}`;
  const cached = valueFormatters.get(key);
  if (cached) return cached;
  const formatter = new Intl.NumberFormat(locale, assetType === "etf"
    ? { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }
    : { minimumFractionDigits: 2, maximumFractionDigits: 2 }
  );
  valueFormatters.set(key, formatter);
  return formatter;
}

function decimalFormatter(locale: Locale): Intl.NumberFormat {
  const cached = decimalFormatters.get(locale);
  if (cached) return cached;
  const formatter = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  decimalFormatters.set(locale, formatter);
  return formatter;
}

export function formatMarketContextValue(value: number, assetType: MarketContextAssetType, locale: Locale): string {
  return valueFormatter(assetType, locale).format(value);
}

export function formatMarketContextChange(value: number, locale: Locale): string {
  const formatted = decimalFormatter(locale).format(Math.abs(value));
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${formatted}`;
}

export function formatMarketContextPercent(value: number, locale: Locale): string {
  return `${formatMarketContextChange(value, locale)}%`;
}

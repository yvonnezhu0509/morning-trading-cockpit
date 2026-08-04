import type { FinnhubNewsRecord, NewsRawMetadata } from "@/types/news";

const TICKER_PATTERN = /^[A-Z0-9][A-Z0-9.-]{0,19}$/;

export function isSafeNewsUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export function normalizeNewsUrl(value: string): string {
  const url = new URL(value);
  url.hash = "";
  return url.toString();
}

export function normalizeNewsTickers(values: Iterable<string>): string[] {
  return [...new Set(
    [...values]
      .flatMap((value) => value.split(","))
      .map((value) => value.trim().toUpperCase())
      .filter((value) => TICKER_PATTERN.test(value)),
  )];
}

export function parseFinnhubNewsRecord(value: unknown): FinnhubNewsRecord | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Record<string, unknown>;
  const datetime = item.datetime;
  const id = item.id;
  if (
    typeof item.headline !== "string" ||
    !item.headline.trim() ||
    !isSafeNewsUrl(item.url) ||
    typeof datetime !== "number" ||
    datetime <= 0 ||
    !Number.isFinite(datetime) ||
    Number.isNaN(new Date(datetime * 1000).getTime()) ||
    typeof id !== "number" ||
    !Number.isFinite(id)
  ) return null;

  return {
    category: typeof item.category === "string" ? item.category : "",
    datetime,
    headline: item.headline,
    id,
    image: typeof item.image === "string" ? item.image : "",
    related: typeof item.related === "string" ? item.related : "",
    source: typeof item.source === "string" ? item.source : "",
    summary: typeof item.summary === "string" ? item.summary : "",
    url: item.url,
  };
}

export function mapFinnhubMetadata(
  item: FinnhubNewsRecord,
  requestedTicker: string,
): NewsRawMetadata {
  return {
    category: item.category?.trim() || null,
    image: isSafeNewsUrl(item.image) ? normalizeNewsUrl(item.image) : null,
    related: item.related?.trim() || null,
    requestedTicker,
  };
}

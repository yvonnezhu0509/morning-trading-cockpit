import type { NewsPageResult } from "@/types/news";

const NEWS_DISPLAY_TIME_ZONE = "America/Los_Angeles";

export const RECENT_NEWS_ORDER = {
  primary: "published_at",
  secondary: "id",
  ascending: false,
} as const;

export type KeyedNewsPageResult = {
  requestKey: string;
  result: NewsPageResult;
};

export function getNewsResultForRequest(
  keyedResult: KeyedNewsPageResult | undefined,
  requestKey: string,
): NewsPageResult | undefined {
  return keyedResult?.requestKey === requestKey ? keyedResult.result : undefined;
}

export function getNewsItemIdsForRequest(
  keyedResult: KeyedNewsPageResult | undefined,
  requestKey: string,
): string[] {
  return getNewsResultForRequest(keyedResult, requestKey)?.items.map((item) => item.id) ?? [];
}

export function formatPacificNewsDateTime(value: string | Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: NEWS_DISPLAY_TIME_ZONE,
    timeZoneName: "short",
  }).format(typeof value === "string" ? new Date(value) : value);
}

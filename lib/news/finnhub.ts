import "server-only";

import type { AppErrorCode } from "@/lib/app-errors";
import { parseFinnhubNewsRecord } from "@/lib/news/news-normalization";
import type { FinnhubNewsRecord } from "@/types/news";

const FINNHUB_COMPANY_NEWS_URL = "https://finnhub.io/api/v1/company-news";
const REQUEST_TIMEOUT_MS = 12_000;
const MAX_RETRY_DELAY_MS = 15_000;

export class NewsProviderError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "NewsProviderError";
  }
}

function getFinnhubApiKey(): string {
  const apiKey = process.env.FINNHUB_API_KEY?.trim();
  if (!apiKey) throw new NewsProviderError("NEWS_PROVIDER_NOT_CONFIGURED");
  return apiKey;
}

export function assertFinnhubConfigured(): void {
  getFinnhubApiKey();
}

function retryAfterMs(response: Response, fallback: number): number {
  const value = response.headers.get("retry-after")?.trim();
  if (!value) return fallback;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
  }
  const date = Date.parse(value);
  if (!Number.isNaN(date)) {
    return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_DELAY_MS);
  }
  return fallback;
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function fetchFinnhubCompanyNews(
  ticker: string,
  from: string,
  to: string,
): Promise<FinnhubNewsRecord[]> {
  const apiKey = getFinnhubApiKey();
  const url = new URL(FINNHUB_COMPANY_NEWS_URL);
  url.searchParams.set("symbol", ticker);
  url.searchParams.set("from", from);
  url.searchParams.set("to", to);

  let rateLimitRetries = 0;
  let unavailableRetries = 0;

  while (true) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        headers: { "X-Finnhub-Token": apiKey, Accept: "application/json" },
        signal: controller.signal,
        cache: "no-store",
      });

      if (response.status === 429) {
        if (rateLimitRetries >= 2) {
          throw new NewsProviderError("NEWS_PROVIDER_RATE_LIMITED");
        }
        rateLimitRetries += 1;
        await wait(retryAfterMs(response, rateLimitRetries * 1_000));
        continue;
      }

      if (response.status >= 500) {
        if (unavailableRetries >= 1) {
          throw new NewsProviderError("NEWS_PROVIDER_UNAVAILABLE");
        }
        unavailableRetries += 1;
        await wait(unavailableRetries * 1_000);
        continue;
      }

      if (!response.ok) {
        throw new NewsProviderError("NEWS_PROVIDER_UNAVAILABLE");
      }

      const payload: unknown = await response.json();
      if (!Array.isArray(payload)) {
        throw new NewsProviderError("NEWS_PROVIDER_UNAVAILABLE");
      }
      return payload
        .map(parseFinnhubNewsRecord)
        .filter((item): item is FinnhubNewsRecord => item !== null);
    } catch (error) {
      if (error instanceof NewsProviderError) throw error;
      if (unavailableRetries >= 1) {
        throw new NewsProviderError("NEWS_PROVIDER_UNAVAILABLE");
      }
      unavailableRetries += 1;
      await wait(unavailableRetries * 1_000);
    } finally {
      clearTimeout(timeout);
    }
  }
}

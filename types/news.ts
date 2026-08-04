export const NEWS_SCAN_STATUSES = ["running", "succeeded", "partial", "failed"] as const;

export type NewsScanStatus = (typeof NEWS_SCAN_STATUSES)[number];
export type NewsProvider = "finnhub";

export type FinnhubNewsRecord = {
  category: string;
  datetime: number;
  headline: string;
  id: number;
  image: string;
  related: string;
  source: string;
  summary: string;
  url: string;
};

export type NewsRawMetadata = {
  category: string | null;
  image: string | null;
  related: string | null;
  requestedTicker: string;
};

export type NormalizedNewsItem = {
  provider: NewsProvider;
  externalId: string;
  sourceName: string;
  sourceType: "news";
  title: string;
  summary: string | null;
  url: string;
  publishedAt: string;
  tickers: string[];
  contentHash: string;
  rawMetadata: NewsRawMetadata;
};

export type NewsItem = NormalizedNewsItem & {
  id: string;
  scanRunId: string;
  createdAt: string;
};

export type NewsScanRun = {
  id: string;
  provider: NewsProvider;
  triggerType: "manual";
  status: NewsScanStatus;
  requestedTickers: string[];
  startedAt: string;
  completedAt: string | null;
  fetchedCount: number;
  insertedCount: number;
  duplicateCount: number;
  errorCode: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NewsScanResponse = {
  ok: boolean;
  scanRunId: string;
  status: Exclude<NewsScanStatus, "running">;
  requestedTickerCount: number;
  successfulTickerCount: number;
  failedTickerCount: number;
  fetchedCount: number;
  insertedCount: number;
  duplicateCount: number;
  completedAt: string;
  code?: string;
};

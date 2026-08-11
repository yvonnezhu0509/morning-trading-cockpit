export const LIVE_QUOTE_STATUSES = [
  "available",
  "unavailable",
  "provider_error",
] as const;

export type LiveQuoteStatus = (typeof LIVE_QUOTE_STATUSES)[number];
export type MarketDataProvider = "finnhub" | "fmp";

export type LiveQuote = {
  symbol: string;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  previousClose: number | null;
  provider: MarketDataProvider;
  providerTimestamp: string | null;
  fetchedAt: string | null;
  status: LiveQuoteStatus;
};

export type LiveQuoteSuccessResponse = {
  ok: true;
  quote: LiveQuote;
};

export type LiveQuoteErrorResponse = {
  ok: false;
  code: "UNAUTHORIZED" | "INVALID_TICKER" | "LIVE_QUOTE_NOT_CONFIGURED" | "LIVE_QUOTE_FAILED";
};

export type WatchlistQuoteBatchSuccessResponse = {
  ok: true;
  quotes: Record<string, LiveQuote>;
  unavailable: string[];
};

export type WatchlistQuoteBatchErrorResponse = {
  ok: false;
  code:
    | "UNAUTHORIZED"
    | "INVALID_WATCHLIST_QUOTE_REQUEST"
    | "LIVE_QUOTE_NOT_CONFIGURED"
    | "WATCHLIST_QUOTES_FAILED";
};

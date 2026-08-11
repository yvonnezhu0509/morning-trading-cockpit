import type { LiveQuote } from "@/types/live-quote";

export type WatchlistQuoteState = {
  quotesByTicker: Record<string, LiveQuote>;
  failedTickers: Set<string>;
};

export function mergeWatchlistQuoteResults(
  current: WatchlistQuoteState,
  requestedTickers: readonly string[],
  incomingQuotes: Readonly<Record<string, LiveQuote>>,
): WatchlistQuoteState {
  const quotesByTicker = { ...current.quotesByTicker };
  const failedTickers = new Set(current.failedTickers);

  for (const ticker of requestedTickers) {
    const incoming = incomingQuotes[ticker];
    if (incoming?.status === "available") {
      quotesByTicker[ticker] = incoming;
      failedTickers.delete(ticker);
      continue;
    }
    if (incoming && quotesByTicker[ticker]?.status !== "available") {
      quotesByTicker[ticker] = incoming;
    }
    failedTickers.add(ticker);
  }

  return { quotesByTicker, failedTickers };
}

export function markWatchlistQuoteFailures(
  current: WatchlistQuoteState,
  requestedTickers: readonly string[],
): WatchlistQuoteState {
  const failedTickers = new Set(current.failedTickers);
  for (const ticker of requestedTickers) failedTickers.add(ticker);
  return { quotesByTicker: current.quotesByTicker, failedTickers };
}

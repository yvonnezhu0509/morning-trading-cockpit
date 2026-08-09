import type { PremarketAiDraft } from "@/types/premarket-ai";

export function normalizePremarketAiTickers(values: readonly string[]): string[] {
  return [...new Set(
    values
      .map((value) => value.trim().toUpperCase())
      .filter((value) => /^[A-Z][A-Z0-9.-]{0,9}$/.test(value)),
  )];
}

export function groundPremarketAiDraft(
  draft: PremarketAiDraft,
  activeWatchlistTickers: readonly string[],
): PremarketAiDraft {
  const active = new Set(normalizePremarketAiTickers(activeWatchlistTickers));
  const ground = (values: readonly string[]) =>
    normalizePremarketAiTickers(values).filter((ticker) => active.has(ticker));
  const seenFocus = new Set<string>();

  return {
    ...draft,
    focus_themes: draft.focus_themes.map((theme) => ({
      ...theme,
      related_tickers: ground(theme.related_tickers),
    })),
    market_risks: draft.market_risks.map((risk) => ({
      ...risk,
      affected_tickers: ground(risk.affected_tickers),
    })),
    focus_stocks: draft.focus_stocks.flatMap((stock) => {
      const ticker = normalizePremarketAiTickers([stock.ticker])[0];
      if (!ticker || !active.has(ticker) || seenFocus.has(ticker)) return [];
      seenFocus.add(ticker);
      return [{ ...stock, ticker }];
    }),
  };
}

export function isPremarketAiDraftGrounded(
  draft: PremarketAiDraft,
  activeWatchlistTickers: readonly string[],
): boolean {
  const active = new Set(normalizePremarketAiTickers(activeWatchlistTickers));
  const valid = (values: readonly string[]) => values.every((ticker) => active.has(ticker));
  return (
    draft.focus_stocks.length <= 10 &&
    valid(draft.focus_stocks.map((stock) => stock.ticker)) &&
    draft.focus_stocks.every((stock) => stock.ticker.trim().length > 0) &&
    draft.focus_themes.every((theme) => valid(theme.related_tickers)) &&
    draft.market_risks.every((risk) => valid(risk.affected_tickers))
  );
}

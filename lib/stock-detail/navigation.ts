export function canonicalizeStockTicker(ticker: string): string {
  return ticker.trim().toUpperCase();
}

export function getStockDetailHref(ticker: string): string {
  return `/stock-detail?ticker=${encodeURIComponent(canonicalizeStockTicker(ticker))}`;
}

const TICKER_PATTERN = /^[A-Z0-9]+(?:[.-][A-Z0-9]+)*$/;

export function normalizeTickerValue(value) {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

export function isValidTickerValue(value) {
  const ticker = normalizeTickerValue(value);
  return ticker.length <= 20 && TICKER_PATTERN.test(ticker);
}

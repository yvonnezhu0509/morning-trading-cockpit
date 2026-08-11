function finiteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export function parseFinnhubQuoteValue(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const keys = ["c", "d", "dp", "h", "l", "o", "pc"];
  if (!keys.every((key) => finiteNumber(value[key]))) return null;
  if (value.t !== undefined && (!finiteNumber(value.t) || value.t < 0)) return null;
  const quote = {
    c: value.c,
    d: value.d,
    dp: value.dp,
    h: value.h,
    l: value.l,
    o: value.o,
    pc: value.pc,
    ...(value.t === undefined ? {} : { t: value.t }),
  };
  if (quote.c <= 0 || quote.pc <= 0 || keys.every((key) => quote[key] === 0)) return null;
  if (quote.h < 0 || quote.l < 0 || quote.o < 0) return null;
  if (quote.h > 0 && quote.l > 0 && quote.h < quote.l) return null;
  return quote;
}

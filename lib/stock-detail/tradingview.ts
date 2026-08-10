export const DEFAULT_STOCK_DETAIL_CHART_MODE = "candles" as const;

type SharedTradingViewMapping = {
  displaySymbol: string;
  tradingViewSymbol: string;
  tradingViewUrl: string;
};

export type ResolvedTradingViewSymbol = {
  ticker: string;
  symbol: string;
  url: string;
  source: "market-context" | "stock-detail";
};

export const STOCK_TRADINGVIEW_SYMBOLS = {
  NVDA: "NASDAQ:NVDA",
  AMD: "NASDAQ:AMD",
  AVGO: "NASDAQ:AVGO",
  MU: "NASDAQ:MU",
  WDC: "NASDAQ:WDC",
  SNDK: "NASDAQ:SNDK",
  TSM: "NYSE:TSM",
  ASML: "NASDAQ:ASML",
  ARM: "NASDAQ:ARM",
  MSFT: "NASDAQ:MSFT",
  GOOGL: "NASDAQ:GOOGL",
  AMZN: "NASDAQ:AMZN",
  NOW: "NYSE:NOW",
  CRM: "NYSE:CRM",
  INTU: "NASDAQ:INTU",
  PLTR: "NASDAQ:PLTR",
  V: "NYSE:V",
  UBER: "NYSE:UBER",
  TSLA: "NASDAQ:TSLA",
  AMAT: "NASDAQ:AMAT",
  LRCX: "NASDAQ:LRCX",
  KLAC: "NASDAQ:KLAC",
  QCOM: "NASDAQ:QCOM",
  MRVL: "NASDAQ:MRVL",
  AAPL: "NASDAQ:AAPL",
  META: "NASDAQ:META",
  MDB: "NASDAQ:MDB",
  SNOW: "NYSE:SNOW",
  OKTA: "NASDAQ:OKTA",
  FTNT: "NASDAQ:FTNT",
  CRWD: "NASDAQ:CRWD",
  PANW: "NASDAQ:PANW",
  PYPL: "NASDAQ:PYPL",
  SOFI: "NASDAQ:SOFI",
  NFLX: "NASDAQ:NFLX",
  NKE: "NYSE:NKE",
  ELF: "NYSE:ELF",
  CELH: "NASDAQ:CELH",
  HCA: "NYSE:HCA",
  "BRK.B": "NYSE:BRK.B",
  IBM: "NYSE:IBM",
} as const;

const tradingViewSymbolPattern = /^(NASDAQ|NYSE|AMEX):([A-Z0-9]+(?:\.[A-Z0-9]+)?)$/;

function normalizeTicker(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

function isValidTicker(value: string): boolean {
  return value.length <= 20 && /^[A-Z0-9]+(?:[.-][A-Z0-9]+)*$/.test(value);
}

export function createTradingViewSymbolUrl(symbol: string): string | undefined {
  const match = tradingViewSymbolPattern.exec(symbol);
  if (!match) {
    return undefined;
  }

  return `https://www.tradingview.com/symbols/${match[1]}-${match[2]}/`;
}

export function resolveTradingViewSymbol(
  value: string,
  sharedMappings: readonly SharedTradingViewMapping[] = [],
): ResolvedTradingViewSymbol | undefined {
  const ticker = normalizeTicker(value);
  if (!isValidTicker(ticker)) {
    return undefined;
  }

  const sharedMapping = sharedMappings.find(
    (mapping) => normalizeTicker(mapping.displaySymbol) === ticker,
  );
  if (sharedMapping) {
    return {
      ticker,
      symbol: sharedMapping.tradingViewSymbol,
      url: sharedMapping.tradingViewUrl,
      source: "market-context",
    };
  }

  const symbol = STOCK_TRADINGVIEW_SYMBOLS[
    ticker as keyof typeof STOCK_TRADINGVIEW_SYMBOLS
  ];
  if (!symbol) {
    return undefined;
  }

  const url = createTradingViewSymbolUrl(symbol);
  if (!url) {
    return undefined;
  }

  return { ticker, symbol, url, source: "stock-detail" };
}

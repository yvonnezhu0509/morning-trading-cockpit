import type { Locale } from "@/i18n/config";

export const TRADINGVIEW_ADVANCED_CHART_SCRIPT_URL =
  "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
export const TRADINGVIEW_WIDGET_LOAD_TIMEOUT_MS = 20_000;
export const DEFAULT_MARKET_CONTEXT_CHART_MODE = "line" as const;

export type MarketContextChartMode = "line" | "candles";

export function tradingViewLocale(locale: Locale): "en" | "zh" {
  return locale === "zh-CN" ? "zh" : "en";
}

export function createTradingViewMarketChartOptions(input: {
  symbol: string;
  mode: MarketContextChartMode;
  locale: Locale;
}) {
  return {
    autosize: true,
    symbol: input.symbol,
    interval: "5",
    timezone: "America/New_York",
    theme: "light",
    style: input.mode === "line" ? "2" : "1",
    locale: tradingViewLocale(input.locale),
    allow_symbol_change: false,
    calendar: false,
    details: false,
    hotlist: false,
    hide_side_toolbar: true,
    hide_top_toolbar: false,
    hide_legend: false,
    hide_volume: false,
    save_image: false,
    withdateranges: true,
    backgroundColor: "#ffffff",
    gridColor: "rgba(148, 163, 184, 0.14)",
    support_host: "https://www.tradingview.com",
  } as const;
}

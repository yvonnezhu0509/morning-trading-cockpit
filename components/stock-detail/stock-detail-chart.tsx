"use client";

import { useState, type ReactNode } from "react";
import { CandlestickChart, ChartLine, ExternalLink } from "lucide-react";
import { TradingViewMarketChart } from "@/components/market-context/tradingview-market-chart";
import { useTranslation } from "@/hooks/use-translation";
import { MARKET_CONTEXT_UNIVERSE } from "@/lib/market-context/constants";
import type { TradingViewChartMode } from "@/lib/market-context/tradingview";
import {
  DEFAULT_STOCK_DETAIL_CHART_MODE,
  resolveTradingViewSymbol,
} from "@/lib/stock-detail/tradingview";

export function StockDetailChart({ ticker }: { ticker: string }) {
  const { locale, t } = useTranslation();
  const [mode, setMode] = useState<TradingViewChartMode>(
    DEFAULT_STOCK_DETAIL_CHART_MODE,
  );
  const resolvedSymbol = resolveTradingViewSymbol(
    ticker,
    MARKET_CONTEXT_UNIVERSE,
  );
  const title = t("stockDetail.chart.title", { ticker });

  return (
    <section
      aria-labelledby="stock-detail-chart-title"
      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="stock-detail-chart-title"
            className="truncate text-base font-semibold text-slate-950"
          >
            {title}
          </h2>
          {resolvedSymbol ? (
            <div
              role="group"
              aria-label={t("marketContext.chart.modeLabel")}
              className="mt-2 inline-flex max-w-full rounded-lg border border-slate-200 bg-slate-50 p-1"
            >
              <ModeButton
                active={mode === "line"}
                icon={<ChartLine className="size-3.5" aria-hidden="true" />}
                label={t("marketContext.chart.line")}
                onClick={() => setMode("line")}
              />
              <ModeButton
                active={mode === "candles"}
                icon={<CandlestickChart className="size-3.5" aria-hidden="true" />}
                label={t("marketContext.chart.candles")}
                onClick={() => setMode("candles")}
              />
            </div>
          ) : null}
        </div>

        {resolvedSymbol ? (
          <a
            href={resolvedSymbol.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline"
          >
            {t("marketContext.chart.openTradingView")}
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </a>
        ) : null}
      </div>

      {resolvedSymbol ? (
        <>
          <div className="mt-4 min-w-0">
            <TradingViewMarketChart
              key={`${resolvedSymbol.symbol}-${mode}-${locale}`}
              symbol={resolvedSymbol.symbol}
              mode={mode}
              locale={locale}
              label={title}
              loadingLabel={t("marketContext.chart.loading")}
              errorLabel={t("marketContext.chart.unavailable")}
              heightClassName="h-[400px] sm:h-[560px]"
            />
          </div>
          <p className="tradingview-widget-copyright mt-2 text-center text-[11px] text-slate-400">
            <a
              href={resolvedSymbol.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="hover:text-teal-700 hover:underline"
            >
              {t("marketContext.chart.attribution")}
            </a>
          </p>
        </>
      ) : (
        <div className="mt-4 flex min-h-40 items-center rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-slate-400 ring-1 ring-slate-200">
              <ChartLine className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-medium text-slate-800">
                {t("stockDetail.chart.unavailableForSymbol")}
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                {t("stockDetail.chart.unavailableHelp")}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ModeButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
        active
          ? "bg-white text-teal-700 shadow-sm"
          : "text-slate-500 hover:text-slate-800"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

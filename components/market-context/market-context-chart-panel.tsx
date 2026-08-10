"use client";

import { useState } from "react";
import { CandlestickChart, ChartLine, ExternalLink } from "lucide-react";
import { TradingViewMarketChart } from "@/components/market-context/tradingview-market-chart";
import { useTranslation } from "@/hooks/use-translation";
import {
  DEFAULT_MARKET_CONTEXT_CHART_MODE,
  type MarketContextChartMode,
} from "@/lib/market-context/tradingview";
import type { MarketContextAssetDefinition } from "@/types/market-context";

export function MarketContextChartPanel({
  asset,
}: {
  asset: MarketContextAssetDefinition;
}) {
  const { locale, t } = useTranslation();
  const [mode, setMode] = useState<MarketContextChartMode>(
    DEFAULT_MARKET_CONTEXT_CHART_MODE,
  );
  const title = t("marketContext.chart.title", { symbol: asset.displaySymbol });

  return (
    <div
      id={`market-context-chart-${asset.id}`}
      className="mt-4 min-w-0 rounded-xl border border-slate-200 bg-white p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
          <div
            role="group"
            aria-label={t("marketContext.chart.modeLabel")}
            className="mt-2 inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1"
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
        </div>
        <a
          href={asset.tradingViewUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline"
        >
          {t("marketContext.chart.openTradingView")}
          <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      </div>

      <div className="mt-3">
        <TradingViewMarketChart
          key={`${asset.tradingViewSymbol}-${mode}-${locale}`}
          symbol={asset.tradingViewSymbol}
          mode={mode}
          locale={locale}
          label={title}
          loadingLabel={t("marketContext.chart.loading")}
          errorLabel={t("marketContext.chart.unavailable")}
        />
      </div>

      <p className="tradingview-widget-copyright mt-2 text-center text-[11px] text-slate-400">
        <a
          href={asset.tradingViewUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="hover:text-teal-700 hover:underline"
        >
          {t("marketContext.chart.attribution")}
        </a>
      </p>
    </div>
  );
}

function ModeButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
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

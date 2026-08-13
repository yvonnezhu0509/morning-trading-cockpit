"use client";

import {
  formatTradePercent,
  formatTradePnl,
} from "@/components/trade-journal/trade-journal-format";
import { useTranslation } from "@/hooks/use-translation";
import type { PerformanceMetrics } from "@/types/performance-analytics";

function performanceClassName(value: number | null): string {
  if (value === null || value === 0) return "text-slate-950";
  return value > 0 ? "text-emerald-700" : "text-rose-700";
}

export function formatPayoffRatio(value: number | null, locale: string): string {
  if (value === null || !Number.isFinite(value)) return "—";
  return `${new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)}×`;
}

export function PerformanceSummary({ metrics }: { metrics: PerformanceMetrics }) {
  const { locale, t } = useTranslation();
  const cards = [
    {
      key: "sample",
      label: t("performance.metric.closedTrades"),
      value: new Intl.NumberFormat(locale).format(metrics.sampleCount),
    },
    {
      key: "pnl",
      label: t("performance.metric.realizedPnl"),
      value: formatTradePnl(metrics.realizedPnl, locale),
      className: performanceClassName(metrics.realizedPnl),
    },
    {
      key: "win-rate",
      label: t("performance.metric.winRate"),
      value:
        metrics.winRatePercent === null
          ? "—"
          : formatTradePercent(metrics.winRatePercent, locale),
    },
    {
      key: "average-return",
      label: t("performance.metric.averageReturn"),
      value:
        metrics.averageReturnPercent === null
          ? "—"
          : formatTradePercent(metrics.averageReturnPercent, locale),
      className: performanceClassName(metrics.averageReturnPercent),
    },
    {
      key: "average-win",
      label: t("performance.metric.averageWin"),
      value: metrics.averageWin === null ? "—" : formatTradePnl(metrics.averageWin, locale),
      className: metrics.averageWin === null ? "text-slate-950" : "text-emerald-700",
    },
    {
      key: "average-loss",
      label: t("performance.metric.averageLoss"),
      value: metrics.averageLoss === null ? "—" : formatTradePnl(metrics.averageLoss, locale),
      className: metrics.averageLoss === null ? "text-slate-950" : "text-rose-700",
    },
    {
      key: "payoff",
      label: t("performance.metric.payoffRatio"),
      value: formatPayoffRatio(metrics.payoffRatio, locale),
    },
    {
      key: "expectancy",
      label: t("performance.metric.expectancy"),
      value: metrics.expectancy === null ? "—" : formatTradePnl(metrics.expectancy, locale),
      className: performanceClassName(metrics.expectancy),
    },
  ];

  return (
    <section aria-labelledby="performance-summary-heading">
      <div>
        <h2 id="performance-summary-heading" className="text-lg font-semibold tracking-[-0.02em] text-slate-950">
          {t("performance.summary.title")}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {t("performance.summary.description")}
        </p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 2xl:grid-cols-8">
        {cards.map((card) => (
          <div key={card.key} className="min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-4">
            <p className="min-h-8 text-xs font-medium leading-4 text-slate-500 2xl:min-h-12">
              {card.label}
            </p>
            <p className={`mt-2 truncate text-xl font-semibold tracking-[-0.03em] tabular-nums ${card.className ?? "text-slate-950"}`}>
              {card.value}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

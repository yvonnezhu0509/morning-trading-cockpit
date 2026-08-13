"use client";

import {
  formatTradePercent,
  formatTradePnl,
} from "@/components/trade-journal/trade-journal-format";
import { useTranslation } from "@/hooks/use-translation";
import type { DirectionPerformance } from "@/types/performance-analytics";

export function DirectionComparison({
  rows,
}: {
  rows: readonly DirectionPerformance[];
}) {
  const { locale, t } = useTranslation();

  const cells = (row: DirectionPerformance) => [
    new Intl.NumberFormat(locale).format(row.metrics.sampleCount),
    row.metrics.sampleCount > 0
      ? formatTradePnl(row.metrics.realizedPnl, locale)
      : "—",
    row.metrics.winRatePercent === null
      ? "—"
      : formatTradePercent(row.metrics.winRatePercent, locale),
    row.metrics.averageReturnPercent === null
      ? "—"
      : formatTradePercent(row.metrics.averageReturnPercent, locale),
    row.metrics.expectancy === null
      ? "—"
      : formatTradePnl(row.metrics.expectancy, locale),
  ];

  const labels = [
    t("performance.metric.sampleCount"),
    t("performance.metric.realizedPnl"),
    t("performance.metric.winRate"),
    t("performance.metric.averageReturn"),
    t("performance.metric.expectancy"),
  ];

  return (
    <section aria-labelledby="performance-direction-heading">
      <h2 id="performance-direction-heading" className="text-lg font-semibold tracking-[-0.02em] text-slate-950">
        {t("performance.direction.title")}
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        {t("performance.direction.description")}
      </p>

      <div className="mt-4 hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
        <table className="w-full table-fixed border-collapse text-left">
          <caption className="sr-only">{t("performance.direction.caption")}</caption>
          <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-[0.05em] text-slate-500">
            <tr>
              <th className="w-[20%] px-5 py-3.5" scope="col">{t("performance.metric.direction")}</th>
              {labels.map((label) => (
                <th key={label} className="w-[16%] px-4 py-3.5" scope="col">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.direction} className="border-b border-slate-100 text-sm last:border-b-0">
                <th scope="row" className="px-5 py-4 font-semibold text-slate-900">
                  {t(`tradeJournal.direction.${row.direction}`)}
                </th>
                {cells(row).map((value, index) => (
                  <td key={labels[index]} className="px-4 py-4 tabular-nums text-slate-700">{value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid gap-3 md:hidden">
        {rows.map((row) => (
          <article key={row.direction} className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="font-semibold text-slate-950">
              {t(`tradeJournal.direction.${row.direction}`)}
            </h3>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4">
              {labels.map((label, index) => (
                <div key={label}>
                  <dt className="text-xs font-medium text-slate-500">{label}</dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums text-slate-800">{cells(row)[index]}</dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}

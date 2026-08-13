"use client";

import {
  formatTradePercent,
  formatTradePnl,
} from "@/components/trade-journal/trade-journal-format";
import { formatPayoffRatio } from "@/components/performance/performance-summary";
import { useTranslation } from "@/hooks/use-translation";
import type { PlaybookPerformanceDisplay } from "@/types/performance-analytics";

export function PlaybookPerformanceTable({
  groups,
}: {
  groups: readonly PlaybookPerformanceDisplay[];
}) {
  const { locale, t } = useTranslation();
  const sortedGroups = groups.toSorted(
    (left, right) =>
      Number(left.status === "unlinked") - Number(right.status === "unlinked") ||
      String(left.name ?? "").localeCompare(String(right.name ?? ""), locale) ||
      String(left.playbookId ?? "").localeCompare(String(right.playbookId ?? "")),
  );

  const nameFor = (group: PlaybookPerformanceDisplay) =>
    group.status === "unlinked"
      ? t("performance.playbook.noPlaybook")
      : group.name ?? t("performance.playbook.historicalUnknown");

  const valuesFor = (group: PlaybookPerformanceDisplay) => [
    new Intl.NumberFormat(locale).format(group.metrics.sampleCount),
    formatTradePnl(group.metrics.realizedPnl, locale),
    group.metrics.winRatePercent === null ? "—" : formatTradePercent(group.metrics.winRatePercent, locale),
    group.metrics.averageReturnPercent === null ? "—" : formatTradePercent(group.metrics.averageReturnPercent, locale),
    group.metrics.expectancy === null ? "—" : formatTradePnl(group.metrics.expectancy, locale),
    formatPayoffRatio(group.metrics.payoffRatio, locale),
  ];

  const labels = [
    t("performance.metric.sampleCount"),
    t("performance.metric.realizedPnl"),
    t("performance.metric.winRate"),
    t("performance.metric.averageReturn"),
    t("performance.metric.expectancy"),
    t("performance.metric.payoffRatio"),
  ];

  return (
    <section aria-labelledby="performance-playbook-heading">
      <h2 id="performance-playbook-heading" className="text-lg font-semibold tracking-[-0.02em] text-slate-950">
        {t("performance.playbook.title")}
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        {t("performance.playbook.description")}
      </p>

      <div className="mt-4 hidden overflow-hidden rounded-xl border border-slate-200 bg-white xl:block">
        <table className="w-full table-fixed border-collapse text-left">
          <caption className="sr-only">{t("performance.playbook.caption")}</caption>
          <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-[0.05em] text-slate-500">
            <tr>
              <th scope="col" className="w-[28%] px-5 py-3.5">{t("performance.metric.playbook")}</th>
              {labels.map((label) => (
                <th scope="col" key={label} className="w-[12%] px-3 py-3.5">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sortedGroups.map((group) => (
              <tr key={group.playbookId ?? "unlinked"} className="border-b border-slate-100 text-sm last:border-b-0">
                <th scope="row" className="px-5 py-4 font-normal">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-semibold text-slate-900">{nameFor(group)}</span>
                    {group.status === "archived" ? (
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                        {t("performance.playbook.archived")}
                      </span>
                    ) : group.status === "historical" ? (
                      <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                        {t("performance.playbook.historical")}
                      </span>
                    ) : null}
                  </div>
                  {group.category ? <span className="mt-1 block truncate text-xs text-slate-500">{group.category}</span> : null}
                </th>
                {valuesFor(group).map((value, index) => (
                  <td key={labels[index]} className="px-3 py-4 tabular-nums text-slate-700">{value}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid gap-3 xl:hidden">
        {sortedGroups.map((group) => (
          <article key={group.playbookId ?? "unlinked"} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex min-w-0 items-center gap-2">
              <h3 className="truncate font-semibold text-slate-950">{nameFor(group)}</h3>
              {group.status === "archived" || group.status === "historical" ? (
                <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                  {t(group.status === "archived" ? "performance.playbook.archived" : "performance.playbook.historical")}
                </span>
              ) : null}
            </div>
            {group.category ? <p className="mt-1 text-xs text-slate-500">{group.category}</p> : null}
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
              {labels.map((label, index) => (
                <div key={label}>
                  <dt className="text-xs font-medium text-slate-500">{label}</dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums text-slate-800">{valuesFor(group)[index]}</dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </section>
  );
}

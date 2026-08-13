"use client";

import { FilterX, Search } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { normalizeTradeTicker } from "@/lib/trade-journal";
import {
  NO_PLAYBOOK_FILTER,
  type PerformanceFilters,
  type PerformancePlaybookOption,
} from "@/types/performance-analytics";

type PerformanceFiltersProps = {
  filters: PerformanceFilters;
  playbookOptions: readonly PerformancePlaybookOption[];
  playbooksUnavailable: boolean;
  onChange: (filters: PerformanceFilters) => void;
  onClear: () => void;
};

const fieldClassName =
  "mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

export function PerformanceFilters({
  filters,
  playbookOptions,
  playbooksUnavailable,
  onChange,
  onClear,
}: PerformanceFiltersProps) {
  const { t } = useTranslation();
  const hasFilters = Object.values(filters).some((value) => value && value !== "all");

  const update = <Key extends keyof PerformanceFilters>(
    key: Key,
    value: PerformanceFilters[Key],
  ) => onChange({ ...filters, [key]: value });

  const playbookLabel = (option: PerformancePlaybookOption) => {
    if (option.value === NO_PLAYBOOK_FILTER) {
      return t("performance.playbook.noPlaybook");
    }

    const name = option.name ?? t("performance.playbook.historicalUnknown");
    if (option.status === "archived") {
      return `${name} · ${t("performance.playbook.archived")}`;
    }
    if (option.status === "historical") {
      return `${name} · ${t("performance.playbook.historical")}`;
    }
    return name;
  };

  return (
    <section
      aria-labelledby="performance-filters-heading"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 id="performance-filters-heading" className="text-sm font-semibold text-slate-950">
            {t("performance.filters.title")}
          </h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {t("performance.filters.exitDateHelp")}
          </p>
        </div>
        <button
          type="button"
          onClick={onClear}
          disabled={!hasFilters}
          className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <FilterX aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
          {t("common.clearFilters")}
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(150px,.7fr)_minmax(150px,.7fr)_minmax(210px,1fr)_minmax(150px,.7fr)_minmax(220px,1fr)]">
        <label className="text-xs font-medium text-slate-500">
          {t("performance.filters.fromDate")}
          <input
            type="date"
            value={filters.fromDate}
            max={filters.toDate || undefined}
            onChange={(event) => update("fromDate", event.target.value)}
            className={fieldClassName}
          />
        </label>

        <label className="text-xs font-medium text-slate-500">
          {t("performance.filters.toDate")}
          <input
            type="date"
            value={filters.toDate}
            min={filters.fromDate || undefined}
            onChange={(event) => update("toDate", event.target.value)}
            className={fieldClassName}
          />
        </label>

        <label className="text-xs font-medium text-slate-500">
          {t("performance.filters.ticker")}
          <span className="relative mt-1.5 block">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              strokeWidth={1.8}
            />
            <input
              type="search"
              value={filters.ticker}
              onChange={(event) => update("ticker", normalizeTradeTicker(event.target.value))}
              placeholder={t("performance.filters.tickerPlaceholder")}
              autoCapitalize="characters"
              spellCheck={false}
              className={`${fieldClassName} mt-0 pl-9 font-medium tracking-[0.03em]`}
            />
          </span>
        </label>

        <label className="text-xs font-medium text-slate-500">
          {t("performance.filters.direction")}
          <select
            value={filters.direction}
            onChange={(event) =>
              update("direction", event.target.value as PerformanceFilters["direction"])
            }
            className={fieldClassName}
          >
            <option value="all">{t("performance.filters.allDirections")}</option>
            <option value="long">{t("tradeJournal.direction.long")}</option>
            <option value="short">{t("tradeJournal.direction.short")}</option>
          </select>
        </label>

        <label className="text-xs font-medium text-slate-500">
          {t("performance.filters.playbook")}
          <select
            value={filters.playbook}
            onChange={(event) => update("playbook", event.target.value)}
            className={fieldClassName}
          >
            <option value="all">{t("performance.filters.allPlaybooks")}</option>
            {playbookOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {playbookLabel(option)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {playbooksUnavailable ? (
        <p className="mt-3 text-xs leading-5 text-amber-700">
          {t("performance.playbook.metadataUnavailable")}
        </p>
      ) : null}
    </section>
  );
}

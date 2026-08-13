"use client";

import Link from "next/link";
import { ChartColumnIncreasing, NotebookPen } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

type PerformanceEmptyStateProps = {
  kind: "no-trades" | "no-closed" | "no-filtered";
  onClearFilters?: () => void;
};

export function PerformanceEmptyState({
  kind,
  onClearFilters,
}: PerformanceEmptyStateProps) {
  const { t } = useTranslation();
  const isFiltered = kind === "no-filtered";
  const Icon = isFiltered ? ChartColumnIncreasing : NotebookPen;

  return (
    <section className="flex min-h-72 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <div className="max-w-md">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          <Icon aria-hidden="true" className="size-6" strokeWidth={1.7} />
        </span>
        <h2 className="mt-5 text-lg font-semibold text-slate-950">
          {t(`performance.empty.${kind}.title`)}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {t(`performance.empty.${kind}.description`)}
        </p>
        {isFiltered && onClearFilters ? (
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-5 inline-flex items-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
          >
            {t("common.clearFilters")}
          </button>
        ) : (
          <Link
            href="/trade-journal"
            className="mt-5 inline-flex items-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
          >
            {t("performance.empty.openJournal")}
          </Link>
        )}
      </div>
    </section>
  );
}

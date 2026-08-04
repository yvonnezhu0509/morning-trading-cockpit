"use client";

import { Download, LoaderCircle, Plus, Star } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

type WatchlistEmptyStateProps = {
  isImporting: boolean;
  onAdd: () => void;
  onImport: () => void;
};

export function WatchlistEmptyState({
  isImporting,
  onAdd,
  onImport,
}: WatchlistEmptyStateProps) {
  const { t } = useTranslation();
  return (
    <section className="flex min-h-80 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-7 text-center sm:p-10">
      <div className="max-w-lg">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          <Star aria-hidden="true" className="size-6" strokeWidth={1.7} />
        </span>
        <h2 className="mt-5 text-lg font-semibold text-slate-950">{t("watchlist.empty.title")}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {t("watchlist.empty.description")}
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onAdd}
            disabled={isImporting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
            {t("watchlist.empty.addFirst")}
          </button>
          <button
            type="button"
            onClick={onImport}
            disabled={isImporting}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isImporting ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={1.8} />
            ) : (
              <Download aria-hidden="true" className="size-4" strokeWidth={1.8} />
            )}
            {isImporting ? t("watchlist.empty.importing") : t("watchlist.empty.import")}
          </button>
        </div>
      </div>
    </section>
  );
}

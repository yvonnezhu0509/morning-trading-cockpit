"use client";

import { NotebookPen, Plus } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

export function TradeJournalEmptyState({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation();

  return (
    <section className="flex min-h-72 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <div className="max-w-md">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          <NotebookPen aria-hidden="true" className="size-6" strokeWidth={1.7} />
        </span>
        <h2 className="mt-5 text-lg font-semibold text-slate-950">
          {t("tradeJournal.empty.title")}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {t("tradeJournal.empty.description")}
        </p>
        <button
          type="button"
          onClick={onAdd}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
          {t("tradeJournal.empty.action")}
        </button>
      </div>
    </section>
  );
}

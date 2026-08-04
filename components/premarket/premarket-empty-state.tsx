"use client";

import { CalendarPlus, LoaderCircle } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

type Props = { onCreate: () => void; isCreating: boolean };

export function PremarketEmptyState({ onCreate, isCreating }: Props) {
  const { t } = useTranslation();
  return (
    <section className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <span className="mx-auto flex size-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
        <CalendarPlus className="size-5" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-slate-950">{t("premarket.empty.title")}</h2>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-600">{t("premarket.empty.description")}</p>
      <p className="mx-auto mt-1 max-w-xl text-xs leading-5 text-slate-500">{t("premarket.empty.watchlistNote")}</p>
      <button
        type="button"
        onClick={onCreate}
        disabled={isCreating}
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isCreating ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <CalendarPlus className="size-4" aria-hidden="true" />}
        {t(isCreating ? "premarket.creating" : "premarket.createFromWatchlist")}
      </button>
    </section>
  );
}

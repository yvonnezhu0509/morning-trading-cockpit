"use client";

import { Search } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

type Props = {
  ticker: string;
  source: string;
  onlyCurrentDate: boolean;
  hasFilters: boolean;
  onTickerChange: (value: string) => void;
  onSourceChange: (value: string) => void;
  onCurrentDateChange: (value: boolean) => void;
  onClear: () => void;
};

export function NewsFilters(props: Props) {
  const { t } = useTranslation();
  const inputClass = "w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_minmax(180px,1fr)_auto_auto]">
      <label className="relative block">
        <span className="sr-only">{t("news.filters.ticker")}</span>
        <Search className="pointer-events-none absolute left-3 top-3 size-4 text-slate-400" aria-hidden="true" />
        <input value={props.ticker} onChange={(event) => props.onTickerChange(event.target.value)} placeholder={t("news.filters.tickerPlaceholder")} className={inputClass} />
      </label>
      <label className="relative block">
        <span className="sr-only">{t("news.filters.source")}</span>
        <Search className="pointer-events-none absolute left-3 top-3 size-4 text-slate-400" aria-hidden="true" />
        <input value={props.source} onChange={(event) => props.onSourceChange(event.target.value)} placeholder={t("news.filters.sourcePlaceholder")} className={inputClass} />
      </label>
      <label className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700">
        <input type="checkbox" checked={props.onlyCurrentDate} onChange={(event) => props.onCurrentDateChange(event.target.checked)} className="size-4 accent-teal-700" />
        {t("news.filters.currentDate")}
      </label>
      {props.hasFilters ? (
        <button type="button" onClick={props.onClear} className="rounded-lg px-3 py-2 text-sm font-medium text-teal-700 hover:bg-teal-50">
          {t("common.clearFilters")}
        </button>
      ) : <span />}
    </div>
  );
}

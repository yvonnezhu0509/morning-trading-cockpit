"use client";

import { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import { useTranslation } from "@/hooks/use-translation";
import { getPremarketCompleteness } from "@/lib/premarket-plan";
import {
  PREMARKET_CLASSIFICATIONS,
  PREMARKET_DIRECTIONS,
  type PremarketClassification,
  type PremarketDirection,
  type PremarketPlanItem,
} from "@/types/premarket-plan";

type SortMode = "importance" | "ticker" | "classification";
type Props = { items: PremarketPlanItem[]; onOpen: (item: PremarketPlanItem) => void };

export function PremarketPlanTable({ items, onOpen }: Props) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [classification, setClassification] = useState<PremarketClassification | "all">("all");
  const [direction, setDirection] = useState<PremarketDirection | "all">("all");
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("importance");

  const visibleItems = useMemo(() => {
    const query = search.trim().toUpperCase();
    const filtered = items.filter((item) =>
      (!query || item.ticker.includes(query)) &&
      (classification === "all" || item.classification === classification) &&
      (direction === "all" || item.direction === direction) &&
      (!onlyIncomplete || getPremarketCompleteness(item) !== "complete"),
    );
    return filtered.sort((left, right) => {
      if (sortMode === "ticker") return left.ticker.localeCompare(right.ticker);
      if (sortMode === "classification") return left.classification.localeCompare(right.classification) || left.ticker.localeCompare(right.ticker);
      return right.importanceScore - left.importanceScore || left.ticker.localeCompare(right.ticker);
    });
  }, [classification, direction, items, onlyIncomplete, search, sortMode]);

  const hasFilters = Boolean(search || classification !== "all" || direction !== "all" || onlyIncomplete || sortMode !== "importance");
  const selectClass = "rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

  function clearFilters() {
    setSearch("");
    setClassification("all");
    setDirection("all");
    setOnlyIncomplete(false);
    setSortMode("importance");
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-lg font-semibold text-slate-950">{t("premarket.table.title")}</h2><p className="mt-1 text-sm text-slate-500">{t("premarket.table.count", { filtered: visibleItems.length, total: items.length })}</p></div>
          {hasFilters ? <button type="button" onClick={clearFilters} className="text-sm font-medium text-teal-700 hover:text-teal-800">{t("common.clearFilters")}</button> : null}
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_190px_170px_155px_auto]">
          <label className="relative block"><span className="sr-only">{t("premarket.table.search")}</span><Search className="pointer-events-none absolute left-3 top-3 size-4 text-slate-400" aria-hidden="true" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("premarket.table.searchPlaceholder")} className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
          <label><span className="sr-only">{t("premarket.table.classification")}</span><select value={classification} onChange={(event) => setClassification(event.target.value as typeof classification)} className={`${selectClass} w-full`}><option value="all">{t("premarket.table.allClassifications")}</option>{PREMARKET_CLASSIFICATIONS.map((value) => <option key={value} value={value}>{t(`premarket.classification.${value}`)}</option>)}</select></label>
          <label><span className="sr-only">{t("premarket.table.direction")}</span><select value={direction} onChange={(event) => setDirection(event.target.value as typeof direction)} className={`${selectClass} w-full`}><option value="all">{t("premarket.table.allDirections")}</option>{PREMARKET_DIRECTIONS.map((value) => <option key={value} value={value}>{t(`premarket.direction.${value}`)}</option>)}</select></label>
          <label><span className="sr-only">{t("premarket.table.sort")}</span><select value={sortMode} onChange={(event) => setSortMode(event.target.value as SortMode)} className={`${selectClass} w-full`}><option value="importance">{t("premarket.table.sortImportance")}</option><option value="ticker">{t("premarket.table.sortTicker")}</option><option value="classification">{t("premarket.table.sortClassification")}</option></select></label>
          <label className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm text-slate-700"><input type="checkbox" checked={onlyIncomplete} onChange={(event) => setOnlyIncomplete(event.target.checked)} className="size-4 accent-teal-700" /><SlidersHorizontal className="size-4 text-slate-400" aria-hidden="true" />{t("premarket.table.onlyIncomplete")}</label>
        </div>
      </div>

      {visibleItems.length === 0 ? <p className="px-5 py-12 text-center text-sm text-slate-500">{t("premarket.table.noResults")}</p> : (
        <>
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm"><caption className="sr-only">{t("premarket.table.caption")}</caption>
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">{t("premarket.table.ticker")}</th><th className="px-4 py-3">{t("premarket.table.classification")}</th><th className="px-4 py-3">{t("premarket.table.direction")}</th><th className="px-4 py-3">{t("premarket.table.importance")}</th><th className="px-4 py-3">{t("premarket.table.catalyst")}</th><th className="px-4 py-3">{t("premarket.table.completeness")}</th><th className="px-5 py-3 text-right">{t("premarket.table.actions")}</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{visibleItems.map((item) => <PlanRow key={item.id} item={item} onOpen={onOpen} />)}</tbody>
            </table>
          </div>
          <div className="divide-y divide-slate-100 lg:hidden">{visibleItems.map((item) => <PlanCard key={item.id} item={item} onOpen={onOpen} />)}</div>
        </>
      )}
    </section>
  );
}

function ProgressBadge({ item }: { item: PremarketPlanItem }) {
  const { t } = useTranslation();
  const value = getPremarketCompleteness(item);
  const styles = value === "complete" ? "bg-teal-50 text-teal-700" : value === "in_progress" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${styles}`}>{t(`premarket.completeness.${value}`)}</span>;
}

function PlanRow({ item, onOpen }: { item: PremarketPlanItem; onOpen: (item: PremarketPlanItem) => void }) {
  const { t } = useTranslation();
  return <tr className="text-slate-700"><td className="px-5 py-4"><StockTickerLink ticker={item.ticker} className="font-semibold" /></td><td className="px-4 py-4">{t(`premarket.classification.${item.classification}`)}</td><td className="px-4 py-4">{t(`premarket.direction.${item.direction}`)}</td><td className="px-4 py-4 tabular-nums">{item.importanceScore}</td><td className="max-w-60 px-4 py-4"><p className="line-clamp-2 text-slate-600">{item.catalystSummary || t("premarket.table.noCatalyst")}</p></td><td className="px-4 py-4"><ProgressBadge item={item} /></td><td className="px-5 py-4 text-right"><button type="button" onClick={() => onOpen(item)} className="font-medium text-teal-700 hover:text-teal-900">{t("premarket.table.review")}</button></td></tr>;
}

function PlanCard({ item, onOpen }: { item: PremarketPlanItem; onOpen: (item: PremarketPlanItem) => void }) {
  const { t } = useTranslation();
  return <article className="p-5"><div className="flex items-start justify-between gap-4"><div><h3 className="font-semibold text-slate-950"><StockTickerLink ticker={item.ticker} className="font-semibold" /></h3><p className="mt-1 text-sm text-slate-500">{t(`premarket.classification.${item.classification}`)} · {t(`premarket.direction.${item.direction}`)}</p></div><ProgressBadge item={item} /></div><p className="mt-3 line-clamp-2 text-sm leading-6 text-slate-600">{item.catalystSummary || t("premarket.table.noCatalyst")}</p><div className="mt-4 flex items-center justify-between"><span className="text-sm text-slate-600">{t("premarket.table.importance")}: <strong className="text-slate-900">{item.importanceScore}</strong></span><button type="button" onClick={() => onOpen(item)} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-teal-700 hover:bg-teal-50">{t("premarket.table.review")}</button></div></article>;
}

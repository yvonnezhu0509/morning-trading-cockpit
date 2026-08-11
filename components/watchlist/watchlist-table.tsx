"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FilterX,
  LoaderCircle,
  Pencil,
  Search,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import { useFreshnessClock } from "@/hooks/use-freshness-clock";
import { useVisibleTickers } from "@/hooks/use-visible-tickers";
import { isLiveQuoteStale } from "@/lib/live-quotes/freshness";
import type { LiveQuote } from "@/types/live-quote";
import type { WatchlistItem, WatchlistPriority, WatchlistSector } from "@/types/watchlist";
import { WATCHLIST_SECTORS } from "@/types/watchlist";
import { WATCHLIST_SECTOR_LABEL_KEYS } from "@/lib/watchlist";
import { useTranslation } from "@/hooks/use-translation";

type WatchlistTableProps = {
  items: WatchlistItem[];
  quotesByTicker: Readonly<Record<string, LiveQuote>>;
  failedTickers: ReadonlySet<string>;
  isRefreshingQuotes: boolean;
  deletingIds: ReadonlySet<string>;
  togglingIds: ReadonlySet<string>;
  savingId?: string;
  onVisibleTickersChange: (tickers: string[]) => void;
  onEdit: (item: WatchlistItem) => void;
  onToggleActive: (item: WatchlistItem) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

type PriorityFilter = "all" | WatchlistPriority;
type ActiveFilter = "all" | "active" | "inactive";
type SectorFilter = "all" | WatchlistSector;

const filterClassName =
  "mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

function PriorityBadge({ priority }: { priority: WatchlistPriority }) {
  return (
    <span
      className={`inline-flex min-w-7 items-center justify-center rounded-md px-2 py-1 text-xs font-semibold ${
        priority === "A"
          ? "bg-teal-50 text-teal-800"
          : "bg-slate-100 text-slate-600"
      }`}
    >
      {priority}
    </span>
  );
}

function ActiveToggle({
  item,
  isBusy,
  isToggling,
  onToggle,
}: {
  item: WatchlistItem;
  isBusy: boolean;
  isToggling: boolean;
  onToggle: () => void;
}) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={item.active}
      aria-label={`${t(item.active ? "watchlist.toggle.disable" : "watchlist.toggle.enable")} ${item.ticker}`}
      onClick={onToggle}
      disabled={isBusy}
      className="inline-flex min-h-8 items-center gap-1.5 rounded-md px-1.5 text-xs font-medium leading-none text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        aria-hidden="true"
        className={`relative h-[18px] w-[34px] shrink-0 rounded-full transition-colors duration-200 motion-reduce:transition-none ${
          item.active ? "bg-teal-700/75" : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute left-0.5 top-1/2 size-3.5 -translate-y-1/2 rounded-full bg-white shadow-[0_1px_2px_rgba(15,23,42,0.22)] ring-1 ring-slate-900/5 transition-transform duration-200 motion-reduce:transition-none ${
            item.active ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </span>
      {isToggling
        ? t("watchlist.toggle.updating")
        : t(item.active ? "watchlist.toggle.enable" : "watchlist.toggle.disable")}
    </button>
  );
}

function RowActions({
  item,
  isBusy,
  isDeleting,
  isSaving,
  onEdit,
  onDelete,
}: {
  item: WatchlistItem;
  isBusy: boolean;
  isDeleting: boolean;
  isSaving: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        onClick={onEdit}
        disabled={isBusy}
        aria-label={t("watchlist.action.editAria", { ticker: item.ticker })}
        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSaving ? (
          <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" strokeWidth={1.8} />
        ) : (
          <Pencil aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        )}
        {isSaving ? t("watchlist.action.saving") : t("common.edit")}
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={isBusy}
        aria-label={t("watchlist.action.deleteAria", { ticker: item.ticker })}
        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isDeleting ? (
          <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" strokeWidth={1.8} />
        ) : (
          <Trash2 aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        )}
        {isDeleting ? t("common.deleting") : t("common.delete")}
      </button>
    </div>
  );
}

function WatchlistQuote({
  quote,
  refreshFailed,
  now,
}: {
  quote: LiveQuote | undefined;
  refreshFailed: boolean;
  now: number;
}) {
  const { locale, t } = useTranslation();
  if (!quote) return <span className="text-sm text-slate-400">—</span>;
  if (quote.status !== "available" || quote.price === null) {
    return <span title={t("liveQuotes.unavailable")} className="text-sm text-slate-400">—<span className="sr-only"> {t("liveQuotes.unavailable")}</span></span>;
  }
  const change = quote.change ?? 0;
  const changePercent = quote.changePercent ?? 0;
  const directionClass = change > 0
    ? "text-teal-700"
    : change < 0
      ? "text-rose-700"
      : "text-slate-500";
  const stale = isLiveQuoteStale(quote.providerTimestamp, new Date(now));
  return (
    <div className="min-w-0 tabular-nums">
      <p className="text-sm font-medium text-slate-800">{formatPrice(quote.price, locale)}</p>
      <p className={`mt-0.5 text-xs font-medium ${directionClass}`}>
        {formatSigned(change, locale)} ({formatPercent(changePercent, locale)})
      </p>
      {stale ? <p className="mt-1 text-[10px] font-medium leading-4 text-amber-700">{t("liveQuotes.stale")}</p> : null}
      {refreshFailed ? (
        <span title={t("liveQuotes.refreshFailed")} className="mt-1 inline-flex text-amber-600">
          <TriangleAlert className="size-3" aria-hidden="true" />
          <span className="sr-only">{t("liveQuotes.refreshFailed")}</span>
        </span>
      ) : null}
    </div>
  );
}

function formatPrice(value: number, locale: "en-US" | "zh-CN"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatSigned(value: number, locale: "en-US" | "zh-CN"): string {
  return new Intl.NumberFormat(locale, {
    signDisplay: "exceptZero",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(value: number, locale: "en-US" | "zh-CN"): string {
  return `${formatSigned(value, locale)}%`;
}

export function WatchlistTable({
  items,
  quotesByTicker,
  failedTickers,
  isRefreshingQuotes,
  deletingIds,
  togglingIds,
  savingId,
  onVisibleTickersChange,
  onEdit,
  onToggleActive,
  onDelete,
}: WatchlistTableProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [sectorFilter, setSectorFilter] = useState<SectorFilter>("all");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("all");
  const { visibleTickers, observeTicker } = useVisibleTickers();
  const now = useFreshnessClock();

  const filteredItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();

    return items.filter((item) => {
      const matchesSearch =
        !query ||
        item.ticker.toLocaleLowerCase().includes(query) ||
        item.companyName.toLocaleLowerCase().includes(query);
      const matchesSector = sectorFilter === "all" || item.sector === sectorFilter;
      const matchesPriority = priorityFilter === "all" || item.priority === priorityFilter;
      const matchesActive =
        activeFilter === "all" ||
        (activeFilter === "active" ? item.active : !item.active);

      return matchesSearch && matchesSector && matchesPriority && matchesActive;
    });
  }, [activeFilter, items, priorityFilter, search, sectorFilter]);

  const activeVisibleTickers = useMemo(() => {
    const active = new Set(items.filter((item) => item.active).map((item) => item.ticker));
    return visibleTickers.filter((ticker) => active.has(ticker));
  }, [items, visibleTickers]);
  const activeVisibleKey = activeVisibleTickers.join(",");

  useEffect(() => {
    onVisibleTickersChange(activeVisibleTickers);
  }, [activeVisibleKey, activeVisibleTickers, onVisibleTickersChange]);

  const hasFilters =
    search.trim() !== "" ||
    sectorFilter !== "all" ||
    priorityFilter !== "all" ||
    activeFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setSectorFilter("all");
    setPriorityFilter("all");
    setActiveFilter("all");
  };

  const confirmDelete = (item: WatchlistItem) => {
    if (window.confirm(t("watchlist.action.deleteConfirm", { ticker: item.ticker }))) {
      void onDelete(item.id);
    }
  };

  return (
    <section aria-labelledby="watchlist-table-heading" className="min-w-0 space-y-4">
      <div>
        <h2 id="watchlist-table-heading" className="text-lg font-semibold tracking-[-0.02em] text-slate-950">
          {t("watchlist.table.title")}
        </h2>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
          <span>{t("watchlist.table.count", { filtered: filteredItems.length, total: items.length })}</span>
          {isRefreshingQuotes ? <span className="text-xs text-teal-700">{t("watchlist.quotes.refreshing")}</span> : null}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.4fr)_minmax(180px,1fr)_minmax(140px,.75fr)_minmax(140px,.8fr)_auto]">
          <label className="text-xs font-medium text-slate-500">
            {t("watchlist.table.search")}
            <span className="relative mt-1.5 block">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" strokeWidth={1.8} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("watchlist.table.searchPlaceholder")}
                className={`${filterClassName} mt-0 pl-9`}
              />
            </span>
          </label>

          <label className="text-xs font-medium text-slate-500">
            {t("watchlist.form.sector")}
            <select
              value={sectorFilter}
              onChange={(event) => setSectorFilter(event.target.value as SectorFilter)}
              className={filterClassName}
            >
              <option value="all">{t("watchlist.table.allSectors")}</option>
              {WATCHLIST_SECTORS.map((sector) => (
                <option key={sector} value={sector}>{t(WATCHLIST_SECTOR_LABEL_KEYS[sector])}</option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-slate-500">
            {t("watchlist.form.priority")}
            <select
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value as PriorityFilter)}
              className={filterClassName}
            >
              <option value="all">{t("watchlist.table.allPriorities")}</option>
              <option value="A">{t("watchlist.table.priorityGrade", { priority: "A" })}</option>
              <option value="B">{t("watchlist.table.priorityGrade", { priority: "B" })}</option>
              <option value="C">{t("watchlist.table.priorityGrade", { priority: "C" })}</option>
            </select>
          </label>

          <label className="text-xs font-medium text-slate-500">
            {t("watchlist.table.activeStatus")}
            <select
              value={activeFilter}
              onChange={(event) => setActiveFilter(event.target.value as ActiveFilter)}
              className={filterClassName}
            >
              <option value="all">{t("watchlist.table.allStatuses")}</option>
              <option value="active">{t("watchlist.table.active")}</option>
              <option value="inactive">{t("watchlist.table.inactive")}</option>
            </select>
          </label>

          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasFilters}
            className="mt-auto inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:col-span-2 xl:col-span-1"
          >
            <FilterX aria-hidden="true" className="size-4" strokeWidth={1.8} />
            {t("common.clearFilters")}
          </button>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-800">{t("watchlist.table.noResults")}</p>
          <button type="button" onClick={clearFilters} className="mt-3 text-sm font-medium text-teal-700 hover:text-teal-800">
            {t("common.clearFilters")}
          </button>
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white xl:block">
            <table className="w-full table-fixed border-collapse text-left">
              <caption className="sr-only">{t("watchlist.table.caption")}</caption>
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-[0.05em] text-slate-500">
                <tr>
                  <th scope="col" className="w-[8%] px-4 py-3.5">{t("watchlist.table.ticker")}</th>
                  <th scope="col" className="w-[12%] px-3 py-3.5">{t("watchlist.table.company")}</th>
                  <th scope="col" className="w-[12%] px-3 py-3.5">{t("watchlist.table.sector")}</th>
                  <th scope="col" className="w-[10%] px-3 py-3.5">{t("watchlist.table.theme")}</th>
                  <th scope="col" className="w-[7%] px-3 py-3.5">{t("watchlist.table.priority")}</th>
                  <th scope="col" className="w-[14%] px-3 py-3.5">{t("watchlist.table.quote")}</th>
                  <th scope="col" className="w-[10%] px-3 py-3.5">{t("watchlist.table.enabled")}</th>
                  <th scope="col" className="w-[14%] px-3 py-3.5">{t("watchlist.table.notes")}</th>
                  <th scope="col" className="w-[13%] px-3 py-3.5">{t("watchlist.table.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const isDeleting = deletingIds.has(item.id);
                  const isToggling = togglingIds.has(item.id);
                  const isSaving = savingId === item.id;
                  const isBusy = isDeleting || isToggling || isSaving;

                  return (
                    <tr key={item.id} ref={observeTicker(item.ticker, "desktop")} data-watchlist-ticker={item.ticker} className="text-sm text-slate-600 transition-colors hover:bg-slate-50/60">
                      <th scope="row" className="truncate px-4 py-4">
                        <StockTickerLink
                          ticker={item.ticker}
                          className="font-semibold tracking-[0.035em]"
                        />
                      </th>
                      <td className="truncate px-3 py-4" title={item.companyName}>{item.companyName || "—"}</td>
                      <td className="px-3 py-4 text-xs leading-5">{t(WATCHLIST_SECTOR_LABEL_KEYS[item.sector])}</td>
                      <td className="truncate px-3 py-4 text-xs" title={item.theme}>{item.theme || "—"}</td>
                      <td className="px-3 py-4"><PriorityBadge priority={item.priority} /></td>
                      <td className="px-3 py-4">
                        <WatchlistQuote quote={quotesByTicker[item.ticker]} refreshFailed={failedTickers.has(item.ticker)} now={now} />
                      </td>
                      <td className="px-3 py-4">
                        <ActiveToggle
                          item={item}
                          isBusy={isBusy}
                          isToggling={isToggling}
                          onToggle={() => void onToggleActive(item)}
                        />
                      </td>
                      <td className="truncate px-3 py-4 text-xs" title={item.notes}>{item.notes || "—"}</td>
                      <td className="px-3 py-4">
                        <RowActions
                          item={item}
                          isBusy={isBusy}
                          isDeleting={isDeleting}
                          isSaving={isSaving}
                          onEdit={() => onEdit(item)}
                          onDelete={() => confirmDelete(item)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 xl:hidden">
            {filteredItems.map((item) => {
              const isDeleting = deletingIds.has(item.id);
              const isToggling = togglingIds.has(item.id);
              const isSaving = savingId === item.id;
              const isBusy = isDeleting || isToggling || isSaving;

              return (
                <article key={item.id} ref={observeTicker(item.ticker, "mobile")} data-watchlist-ticker={item.ticker} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words text-base font-semibold tracking-[0.035em] text-slate-950">
                          <StockTickerLink ticker={item.ticker} className="font-semibold" />
                        </h3>
                        <PriorityBadge priority={item.priority} />
                      </div>
                      <p className="mt-1 break-words text-sm text-slate-600">{item.companyName || t("watchlist.table.noCompany")}</p>
                    </div>
                    <ActiveToggle
                      item={item}
                      isBusy={isBusy}
                      isToggling={isToggling}
                      onToggle={() => void onToggleActive(item)}
                    />
                  </div>

                  <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2.5">
                    <p className="text-[11px] font-medium text-slate-400">{t("watchlist.table.quote")}</p>
                    <div className="mt-1">
                      <WatchlistQuote quote={quotesByTicker[item.ticker]} refreshFailed={failedTickers.has(item.ticker)} now={now} />
                    </div>
                  </div>

                  <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-slate-400">{t("watchlist.table.sector")}</dt>
                      <dd className="mt-1 break-words text-slate-700">{t(WATCHLIST_SECTOR_LABEL_KEYS[item.sector])}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">{t("watchlist.table.theme")}</dt>
                      <dd className="mt-1 break-words text-slate-700">{item.theme || "—"}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-slate-400">{t("watchlist.table.notes")}</dt>
                      <dd className="mt-1 whitespace-pre-wrap break-words leading-5 text-slate-700">{item.notes || "—"}</dd>
                    </div>
                  </dl>

                  <div className="mt-4 border-t border-slate-100 pt-3">
                    <RowActions
                      item={item}
                      isBusy={isBusy}
                      isDeleting={isDeleting}
                      isSaving={isSaving}
                      onEdit={() => onEdit(item)}
                      onDelete={() => confirmDelete(item)}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

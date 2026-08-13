"use client";

import { useMemo, useState } from "react";
import { FilterX, Search } from "lucide-react";
import { TradeJournalEntry } from "@/components/trade-journal/trade-journal-entry";
import { useTranslation } from "@/hooks/use-translation";
import { calculateTradePerformance, normalizeTradeTicker } from "@/lib/trade-journal";
import type {
  TradeDirection,
  TradeJournalEntry as TradeJournalEntryType,
  TradeStatus,
} from "@/types/trade-journal";
import type { Playbook } from "@/types/playbook";

type TradeJournalListProps = {
  entries: TradeJournalEntryType[];
  playbooks: readonly Playbook[];
  deletingIds: ReadonlySet<string>;
  savingId?: string;
  onEdit: (entry: TradeJournalEntryType) => void;
  onDelete: (id: string) => Promise<void>;
};

type StatusFilter = "all" | TradeStatus;
type DirectionFilter = "all" | TradeDirection;

const filterClassName =
  "mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

export function TradeJournalList({
  entries,
  playbooks,
  deletingIds,
  savingId,
  onEdit,
  onDelete,
}: TradeJournalListProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>("all");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const playbookById = useMemo(
    () => new Map(playbooks.map((playbook) => [playbook.id, playbook])),
    [playbooks],
  );

  const filteredEntries = useMemo(() => {
    const query = normalizeTradeTicker(search);

    return entries.filter((entry) => {
      const status = calculateTradePerformance(entry).status;
      return (
        (!query || entry.ticker.includes(query)) &&
        (statusFilter === "all" || status === statusFilter) &&
        (directionFilter === "all" || entry.direction === directionFilter)
      );
    });
  }, [directionFilter, entries, search, statusFilter]);

  const hasFilters =
    search.trim() !== "" || statusFilter !== "all" || directionFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setDirectionFilter("all");
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const confirmDelete = (entry: TradeJournalEntryType) => {
    if (window.confirm(t("tradeJournal.action.deleteConfirm", { ticker: entry.ticker }))) {
      void onDelete(entry.id);
    }
  };

  const renderEntry = (entry: TradeJournalEntryType, variant: "desktop" | "mobile") => (
    <TradeJournalEntry
      key={`${variant}-${entry.id}`}
      entry={entry}
      linkedPlaybook={
        entry.playbookId ? playbookById.get(entry.playbookId) : undefined
      }
      variant={variant}
      isExpanded={expandedIds.has(entry.id)}
      isDeleting={deletingIds.has(entry.id)}
      isSaving={savingId === entry.id}
      onToggleExpanded={() => toggleExpanded(entry.id)}
      onEdit={() => onEdit(entry)}
      onDelete={() => confirmDelete(entry)}
    />
  );

  return (
    <section aria-labelledby="trade-journal-list-heading" className="min-w-0 space-y-4">
      <div>
        <h2
          id="trade-journal-list-heading"
          className="text-lg font-semibold tracking-[-0.02em] text-slate-950"
        >
          {t("tradeJournal.list.title")}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {t("tradeJournal.list.count", {
            filtered: filteredEntries.length,
            total: entries.length,
          })}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1.4fr)_minmax(170px,.8fr)_minmax(170px,.8fr)_auto]">
          <label className="text-xs font-medium text-slate-500">
            {t("tradeJournal.filter.search")}
            <span className="relative mt-1.5 block">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                strokeWidth={1.8}
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("tradeJournal.filter.searchPlaceholder")}
                className={`${filterClassName} mt-0 pl-9`}
              />
            </span>
          </label>

          <label className="text-xs font-medium text-slate-500">
            {t("tradeJournal.field.status")}
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              className={filterClassName}
            >
              <option value="all">{t("tradeJournal.filter.allStatuses")}</option>
              <option value="open">{t("tradeJournal.status.open")}</option>
              <option value="closed">{t("tradeJournal.status.closed")}</option>
            </select>
          </label>

          <label className="text-xs font-medium text-slate-500">
            {t("tradeJournal.field.direction")}
            <select
              value={directionFilter}
              onChange={(event) => setDirectionFilter(event.target.value as DirectionFilter)}
              className={filterClassName}
            >
              <option value="all">{t("tradeJournal.filter.allDirections")}</option>
              <option value="long">{t("tradeJournal.direction.long")}</option>
              <option value="short">{t("tradeJournal.direction.short")}</option>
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

      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-800">
            {t("tradeJournal.filter.noResults")}
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 text-sm font-medium text-teal-700 hover:text-teal-800"
          >
            {t("common.clearFilters")}
          </button>
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white xl:block">
            <table className="w-full table-fixed border-collapse text-left">
              <caption className="sr-only">{t("tradeJournal.list.caption")}</caption>
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-[0.05em] text-slate-500">
                <tr>
                  <th scope="col" className="w-[12%] px-4 py-3.5">{t("tradeJournal.field.date")}</th>
                  <th scope="col" className="w-[7%] px-3 py-3.5">{t("tradeJournal.field.ticker")}</th>
                  <th scope="col" className="w-[8%] px-3 py-3.5">{t("tradeJournal.field.direction")}</th>
                  <th scope="col" className="w-[8%] px-3 py-3.5">{t("tradeJournal.field.status")}</th>
                  <th scope="col" className="w-[13%] px-3 py-3.5">{t("tradeJournal.field.playbook")}</th>
                  <th scope="col" className="w-[10%] px-3 py-3.5">{t("tradeJournal.field.entry")}</th>
                  <th scope="col" className="w-[10%] px-3 py-3.5">{t("tradeJournal.field.exit")}</th>
                  <th scope="col" className="w-[7%] px-3 py-3.5">{t("tradeJournal.field.qty")}</th>
                  <th scope="col" className="w-[9%] px-3 py-3.5">{t("tradeJournal.field.pnl")}</th>
                  <th scope="col" className="w-[8%] px-3 py-3.5">{t("tradeJournal.field.return")}</th>
                  <th scope="col" className="w-[8%] px-3 py-3.5 text-right">{t("tradeJournal.field.actions")}</th>
                </tr>
              </thead>
              <tbody>{filteredEntries.map((entry) => renderEntry(entry, "desktop"))}</tbody>
            </table>
          </div>

          <div className="space-y-3 xl:hidden">
            {filteredEntries.map((entry) => renderEntry(entry, "mobile"))}
          </div>
        </>
      )}
    </section>
  );
}

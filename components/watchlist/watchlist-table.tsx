"use client";

import { useMemo, useState } from "react";
import {
  FilterX,
  LoaderCircle,
  Pencil,
  Search,
  Trash2,
} from "lucide-react";
import type { WatchlistItem, WatchlistPriority, WatchlistSector } from "@/types/watchlist";
import { WATCHLIST_SECTORS } from "@/types/watchlist";

type WatchlistTableProps = {
  items: WatchlistItem[];
  deletingIds: ReadonlySet<string>;
  togglingIds: ReadonlySet<string>;
  savingId?: string;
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
  return (
    <button
      type="button"
      role="switch"
      aria-checked={item.active}
      aria-label={`${item.active ? "停用" : "启用"} ${item.ticker}`}
      onClick={onToggle}
      disabled={isBusy}
      className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span
        aria-hidden="true"
        className={`relative h-5 w-9 rounded-full transition-colors ${
          item.active ? "bg-teal-700" : "bg-slate-300"
        }`}
      >
        <span
          className={`absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-transform ${
            item.active ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </span>
      {isToggling ? "更新中" : item.active ? "启用" : "停用"}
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
  return (
    <div className="flex flex-wrap items-center gap-1">
      <button
        type="button"
        onClick={onEdit}
        disabled={isBusy}
        aria-label={`编辑 ${item.ticker}`}
        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSaving ? (
          <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" strokeWidth={1.8} />
        ) : (
          <Pencil aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        )}
        {isSaving ? "保存中" : "编辑"}
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={isBusy}
        aria-label={`删除 ${item.ticker}`}
        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isDeleting ? (
          <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" strokeWidth={1.8} />
        ) : (
          <Trash2 aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        )}
        {isDeleting ? "删除中" : "删除"}
      </button>
    </div>
  );
}

export function WatchlistTable({
  items,
  deletingIds,
  togglingIds,
  savingId,
  onEdit,
  onToggleActive,
  onDelete,
}: WatchlistTableProps) {
  const [search, setSearch] = useState("");
  const [sectorFilter, setSectorFilter] = useState<SectorFilter>("all");
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("all");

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
    if (window.confirm(`确认从关注列表中删除 ${item.ticker} 吗？`)) {
      void onDelete(item.id);
    }
  };

  return (
    <section aria-labelledby="watchlist-table-heading" className="min-w-0 space-y-4">
      <div>
        <h2 id="watchlist-table-heading" className="text-lg font-semibold tracking-[-0.02em] text-slate-950">
          关注列表
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          显示 {filteredItems.length} / {items.length} 支股票
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.4fr)_minmax(180px,1fr)_minmax(140px,.75fr)_minmax(140px,.8fr)_auto]">
          <label className="text-xs font-medium text-slate-500">
            搜索
            <span className="relative mt-1.5 block">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" strokeWidth={1.8} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Ticker 或公司名称"
                className={`${filterClassName} mt-0 pl-9`}
              />
            </span>
          </label>

          <label className="text-xs font-medium text-slate-500">
            板块
            <select
              value={sectorFilter}
              onChange={(event) => setSectorFilter(event.target.value as SectorFilter)}
              className={filterClassName}
            >
              <option value="all">全部板块</option>
              {WATCHLIST_SECTORS.map((sector) => (
                <option key={sector} value={sector}>{sector}</option>
              ))}
            </select>
          </label>

          <label className="text-xs font-medium text-slate-500">
            优先级
            <select
              value={priorityFilter}
              onChange={(event) => setPriorityFilter(event.target.value as PriorityFilter)}
              className={filterClassName}
            >
              <option value="all">全部优先级</option>
              <option value="A">A级</option>
              <option value="B">B级</option>
              <option value="C">C级</option>
            </select>
          </label>

          <label className="text-xs font-medium text-slate-500">
            启用状态
            <select
              value={activeFilter}
              onChange={(event) => setActiveFilter(event.target.value as ActiveFilter)}
              className={filterClassName}
            >
              <option value="all">全部状态</option>
              <option value="active">已启用</option>
              <option value="inactive">已停用</option>
            </select>
          </label>

          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasFilters}
            className="mt-auto inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:col-span-2 xl:col-span-1"
          >
            <FilterX aria-hidden="true" className="size-4" strokeWidth={1.8} />
            清除筛选
          </button>
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-800">没有符合当前筛选条件的股票</p>
          <button type="button" onClick={clearFilters} className="mt-3 text-sm font-medium text-teal-700 hover:text-teal-800">
            清除筛选
          </button>
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white xl:block">
            <table className="w-full table-fixed border-collapse text-left">
              <caption className="sr-only">Watchlist 股票列表</caption>
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-[0.05em] text-slate-500">
                <tr>
                  <th scope="col" className="w-[9%] px-4 py-3.5">Ticker</th>
                  <th scope="col" className="w-[14%] px-3 py-3.5">公司</th>
                  <th scope="col" className="w-[14%] px-3 py-3.5">板块</th>
                  <th scope="col" className="w-[13%] px-3 py-3.5">主题</th>
                  <th scope="col" className="w-[8%] px-3 py-3.5">优先级</th>
                  <th scope="col" className="w-[11%] px-3 py-3.5">是否启用</th>
                  <th scope="col" className="w-[17%] px-3 py-3.5">备注</th>
                  <th scope="col" className="w-[14%] px-3 py-3.5">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => {
                  const isDeleting = deletingIds.has(item.id);
                  const isToggling = togglingIds.has(item.id);
                  const isSaving = savingId === item.id;
                  const isBusy = isDeleting || isToggling || isSaving;

                  return (
                    <tr key={item.id} className="text-sm text-slate-600 transition-colors hover:bg-slate-50/60">
                      <th scope="row" className="truncate px-4 py-4 font-semibold tracking-[0.035em] text-slate-950">{item.ticker}</th>
                      <td className="truncate px-3 py-4" title={item.companyName}>{item.companyName || "—"}</td>
                      <td className="px-3 py-4 text-xs leading-5">{item.sector}</td>
                      <td className="truncate px-3 py-4 text-xs" title={item.theme}>{item.theme || "—"}</td>
                      <td className="px-3 py-4"><PriorityBadge priority={item.priority} /></td>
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
                <article key={item.id} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5">
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words text-base font-semibold tracking-[0.035em] text-slate-950">{item.ticker}</h3>
                        <PriorityBadge priority={item.priority} />
                      </div>
                      <p className="mt-1 break-words text-sm text-slate-600">{item.companyName || "未填写公司名称"}</p>
                    </div>
                    <ActiveToggle
                      item={item}
                      isBusy={isBusy}
                      isToggling={isToggling}
                      onToggle={() => void onToggleActive(item)}
                    />
                  </div>

                  <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-slate-400">板块</dt>
                      <dd className="mt-1 break-words text-slate-700">{item.sector}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">主题</dt>
                      <dd className="mt-1 break-words text-slate-700">{item.theme || "—"}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-slate-400">备注</dt>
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

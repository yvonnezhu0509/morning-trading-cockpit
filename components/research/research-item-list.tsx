"use client";

import { useMemo, useState } from "react";
import { FilterX, Inbox, Plus, Search } from "lucide-react";
import { ResearchItemCard } from "@/components/research/research-item-card";
import { RESEARCH_STATUS_OPTIONS, RESEARCH_TYPE_OPTIONS } from "@/lib/research-items";
import type { ResearchItem, ResearchItemType, ResearchStatus } from "@/types/research";

type ResearchItemListProps = {
  items: ResearchItem[];
  onItemsChange: (items: ResearchItem[]) => void;
  onAddFirst: () => void;
};

type TypeFilter = "all" | ResearchItemType;
type StatusFilter = "all" | ResearchStatus;

const filterControlClassName =
  "h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

export function ResearchItemList({ items, onItemsChange, onAddFirst }: ResearchItemListProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [tickerSearch, setTickerSearch] = useState("");

  const filteredItems = useMemo(() => {
    const search = tickerSearch.trim().toUpperCase();

    return items.filter((item) => {
      const matchesType = typeFilter === "all" || item.type === typeFilter;
      const matchesStatus = statusFilter === "all" || item.status === statusFilter;
      const matchesTicker = !search || item.tickers.some((ticker) => ticker.includes(search));
      return matchesType && matchesStatus && matchesTicker;
    });
  }, [items, statusFilter, tickerSearch, typeFilter]);

  const hasFilters = typeFilter !== "all" || statusFilter !== "all" || tickerSearch.trim() !== "";

  const clearFilters = () => {
    setTypeFilter("all");
    setStatusFilter("all");
    setTickerSearch("");
  };

  const handleDelete = (id: string) => {
    if (window.confirm("确认删除这条研究输入吗？此操作无法撤销。")) {
      onItemsChange(items.filter((item) => item.id !== id));
    }
  };

  const handleToggleStatus = (id: string) => {
    const now = new Date().toISOString();
    onItemsChange(
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              status: item.status === "unreviewed" ? "reviewed" : "unreviewed",
              updatedAt: now,
            }
          : item,
      ),
    );
  };

  return (
    <section aria-labelledby="research-list-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="research-list-heading" className="text-lg font-semibold tracking-[-0.02em] text-slate-950">
            研究输入
          </h2>
          <p className="mt-1 text-sm text-slate-500">共 {items.length} 条用户输入</p>
        </div>
      </div>

      {items.length > 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(220px,1.4fr)_auto]">
            <label className="text-xs font-medium text-slate-500">
              信息类型
              <select
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value as TypeFilter)}
                className={`${filterControlClassName} mt-1.5 w-full`}
              >
                <option value="all">全部类型</option>
                {RESEARCH_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-slate-500">
              状态
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                className={`${filterControlClassName} mt-1.5 w-full`}
              >
                <option value="all">全部状态</option>
                {RESEARCH_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-slate-500">
              搜索 ticker
              <span className="relative mt-1.5 block">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" strokeWidth={1.8} />
                <input
                  type="search"
                  value={tickerSearch}
                  onChange={(event) => setTickerSearch(event.target.value)}
                  placeholder="例如：MU"
                  className={`${filterControlClassName} w-full pl-9`}
                />
              </span>
            </label>

            <button
              type="button"
              onClick={clearFilters}
              disabled={!hasFilters}
              className="mt-auto inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FilterX aria-hidden="true" className="size-4" strokeWidth={1.8} />
              清除筛选
            </button>
          </div>
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="flex min-h-72 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <div className="max-w-md">
            <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Inbox aria-hidden="true" className="size-6" strokeWidth={1.7} />
            </span>
            <h3 className="mt-5 text-lg font-semibold text-slate-950">还没有研究输入</h3>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              添加你今天观察到的市场现象、传闻或希望 AI 核验的问题。
            </p>
            <button
              type="button"
              onClick={onAddFirst}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
            >
              <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
              添加第一条观察
            </button>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-800">没有符合当前筛选条件的记录</p>
          <button type="button" onClick={clearFilters} className="mt-3 text-sm font-medium text-teal-700 hover:text-teal-800">
            清除筛选
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => (
            <ResearchItemCard
              key={item.id}
              item={item}
              onDelete={handleDelete}
              onToggleStatus={handleToggleStatus}
            />
          ))}
        </div>
      )}
    </section>
  );
}

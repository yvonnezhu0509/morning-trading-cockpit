"use client";

import { Download, LoaderCircle, Plus, Star } from "lucide-react";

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
  return (
    <section className="flex min-h-80 items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-7 text-center sm:p-10">
      <div className="max-w-lg">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
          <Star aria-hidden="true" className="size-6" strokeWidth={1.7} />
        </span>
        <h2 className="mt-5 text-lg font-semibold text-slate-950">还没有关注股票</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          添加每天需要扫描新闻、公告和盘前变化的股票。
        </p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onAdd}
            disabled={isImporting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
            添加第一支股票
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
            {isImporting ? "导入中…" : "导入起始关注列表"}
          </button>
        </div>
      </div>
    </section>
  );
}

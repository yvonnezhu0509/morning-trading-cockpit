"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { WatchlistEmptyState } from "@/components/watchlist/watchlist-empty-state";
import {
  WatchlistForm,
  type WatchlistFormResult,
} from "@/components/watchlist/watchlist-form";
import { WatchlistTable } from "@/components/watchlist/watchlist-table";
import {
  createStarterWatchlist,
  createWatchlistItem,
  deleteWatchlistItem,
  listWatchlistItems,
  setWatchlistItemActive,
  updateWatchlistItem,
  WatchlistError,
} from "@/lib/watchlist-supabase";
import { sortWatchlistItems } from "@/lib/watchlist";
import type { WatchlistItem, WatchlistItemInput } from "@/types/watchlist";

type FormState =
  | { mode: "create" }
  | { mode: "edit"; item: WatchlistItem };

function getFriendlyError(error: unknown, fallback: string): string {
  return error instanceof WatchlistError ? error.message : fallback;
}

function removePendingId(current: Set<string>, id: string): Set<string> {
  const next = new Set(current);
  next.delete(id);
  return next;
}

export function WatchlistPage() {
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string>();
  const [successMessage, setSuccessMessage] = useState<string>();
  const [actionError, setActionError] = useState<string>();
  const [formState, setFormState] = useState<FormState>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
  const loadingRef = useRef(false);
  const initialLoadStartedRef = useRef(false);

  const loadData = useCallback(async () => {
    if (loadingRef.current) {
      return;
    }

    loadingRef.current = true;
    setIsLoading(true);
    setLoadError(undefined);
    setSuccessMessage(undefined);
    setActionError(undefined);

    try {
      const nextItems = await listWatchlistItems();
      setItems(nextItems);
    } catch (error) {
      setLoadError(getFriendlyError(error, "无法加载关注列表，请检查网络后重试。"));
    } finally {
      loadingRef.current = false;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialLoadStartedRef.current) {
      return;
    }

    initialLoadStartedRef.current = true;
    void loadData();
  }, [loadData]);

  const stats = useMemo(
    () => [
      { label: "全部股票", value: items.length },
      { label: "A 级重点", value: items.filter((item) => item.priority === "A").length },
      { label: "当前启用", value: items.filter((item) => item.active).length },
      { label: "覆盖板块", value: new Set(items.map((item) => item.sector)).size },
    ],
    [items],
  );

  const focusForm = () => {
    window.requestAnimationFrame(() => {
      document.getElementById("watchlist-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      document.getElementById("watchlist-ticker")?.focus({ preventScroll: true });
    });
  };

  const openCreateForm = () => {
    setFormState({ mode: "create" });
    setSuccessMessage(undefined);
    setActionError(undefined);
    focusForm();
  };

  const openEditForm = (item: WatchlistItem) => {
    setFormState({ mode: "edit", item });
    setSuccessMessage(undefined);
    setActionError(undefined);
    focusForm();
  };

  const handleSubmit = async (
    input: WatchlistItemInput,
  ): Promise<WatchlistFormResult> => {
    if (!formState || isSubmitting) {
      return { success: false, formError: "正在保存，请稍候。" };
    }

    setIsSubmitting(true);
    setSuccessMessage(undefined);
    setActionError(undefined);

    try {
      if (formState.mode === "create") {
        const createdItem = await createWatchlistItem(input);
        setItems((current) => sortWatchlistItems([createdItem, ...current]));
        setSuccessMessage(`${createdItem.ticker} 已加入关注列表。`);
      } else {
        const updatedItem = await updateWatchlistItem(formState.item.id, input);
        setItems((current) =>
          sortWatchlistItems(
            current.map((item) => (item.id === updatedItem.id ? updatedItem : item)),
          ),
        );
        setSuccessMessage(`${updatedItem.ticker} 已更新。`);
      }

      setFormState(undefined);
      return { success: true };
    } catch (error) {
      const fallbackMessage =
        formState.mode === "create"
          ? "添加股票失败，请稍后重试。"
          : "更新股票失败，请稍后重试。";

      return {
        success: false,
        formError: getFriendlyError(error, fallbackMessage),
      };
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleActive = async (item: WatchlistItem) => {
    if (
      togglingIds.has(item.id) ||
      deletingIds.has(item.id) ||
      (isSubmitting && formState?.mode === "edit" && formState.item.id === item.id)
    ) {
      return;
    }

    const optimisticItem = {
      ...item,
      active: !item.active,
      updatedAt: new Date().toISOString(),
    };

    setTogglingIds((current) => new Set(current).add(item.id));
    setSuccessMessage(undefined);
    setActionError(undefined);
    setItems((current) =>
      sortWatchlistItems(
        current.map((currentItem) =>
          currentItem.id === item.id ? optimisticItem : currentItem,
        ),
      ),
    );

    try {
      const updatedItem = await setWatchlistItemActive(item.id, !item.active);
      setItems((current) =>
        sortWatchlistItems(
          current.map((currentItem) =>
            currentItem.id === item.id ? updatedItem : currentItem,
          ),
        ),
      );
    } catch (error) {
      setItems((current) =>
        sortWatchlistItems(
          current.map((currentItem) =>
            currentItem.id === item.id ? item : currentItem,
          ),
        ),
      );
      setActionError(getFriendlyError(error, "启用状态更新失败，已恢复原状态。"));
    } finally {
      setTogglingIds((current) => removePendingId(current, item.id));
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingIds.has(id) || togglingIds.has(id)) {
      return;
    }

    const item = items.find((currentItem) => currentItem.id === id);
    setDeletingIds((current) => new Set(current).add(id));
    setSuccessMessage(undefined);
    setActionError(undefined);

    try {
      await deleteWatchlistItem(id);
      setItems((current) => current.filter((currentItem) => currentItem.id !== id));
      if (formState?.mode === "edit" && formState.item.id === id) {
        setFormState(undefined);
      }
      setSuccessMessage(
        item ? `${item.ticker} 已从关注列表删除。` : "股票已从关注列表删除。",
      );
    } catch (error) {
      setActionError(getFriendlyError(error, "删除失败，该股票仍保留在列表中。"));
    } finally {
      setDeletingIds((current) => removePendingId(current, id));
    }
  };

  const handleImport = async () => {
    if (isImporting) {
      return;
    }

    const confirmed = window.confirm(
      "确认导入 41 支起始关注股票吗？已存在的 ticker 将自动跳过。",
    );
    if (!confirmed) {
      return;
    }

    setIsImporting(true);
    setSuccessMessage(undefined);
    setActionError(undefined);

    try {
      const result = await createStarterWatchlist();
      setItems((current) => sortWatchlistItems([...result.createdItems, ...current]));
      setSuccessMessage(
        `已新增 ${result.addedCount} 支股票，跳过 ${result.skippedCount} 支已存在股票。`,
      );
    } catch (error) {
      setActionError(
        getFriendlyError(error, "起始关注列表导入失败，请稍后重试。"),
      );
    } finally {
      setIsImporting(false);
    }
  };

  const savingId =
    isSubmitting && formState?.mode === "edit" ? formState.item.id : undefined;

  return (
    <>
      <PageHeader
        title="Watchlist"
        description="管理每天需要扫描新闻、公告和盘前变化的股票"
        action={
          <button
            type="button"
            onClick={openCreateForm}
            disabled={isLoading || Boolean(loadError) || isImporting}
            className="inline-flex w-fit items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            添加股票
          </button>
        }
      />

      <div className="min-w-0 space-y-6 p-5 sm:p-8 lg:p-10">
        {successMessage ? (
          <div
            role="status"
            className="rounded-lg border border-teal-200 bg-white px-4 py-3 text-sm text-teal-800"
          >
            {successMessage}
          </div>
        ) : null}

        {isLoading ? (
          <section
            aria-live="polite"
            aria-busy="true"
            className="flex min-h-72 items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center"
          >
            <div>
              <LoaderCircle
                aria-hidden="true"
                className="mx-auto size-7 animate-spin text-teal-700"
                strokeWidth={1.8}
              />
              <p className="mt-3 text-sm font-medium text-slate-700">
                正在从云端加载关注列表…
              </p>
            </div>
          </section>
        ) : loadError ? (
          <section
            className="rounded-2xl border border-amber-200 bg-white px-6 py-10 text-center"
            role="alert"
          >
            <h2 className="text-base font-semibold text-slate-950">关注列表加载失败</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
            >
              <RefreshCw aria-hidden="true" className="size-4" strokeWidth={1.8} />
              重试加载
            </button>
          </section>
        ) : (
          <>
            <section aria-label="Watchlist 概览" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {stats.map((stat) => (
                <div key={stat.label} className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
                  <p className="text-xs font-medium text-slate-500">{stat.label}</p>
                  <p className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-slate-950">
                    {stat.value}
                  </p>
                </div>
              ))}
            </section>

            {formState ? (
              <WatchlistForm
                key={formState.mode === "create" ? "create" : formState.item.id}
                mode={formState.mode}
                initialItem={formState.mode === "edit" ? formState.item : undefined}
                isSubmitting={isSubmitting}
                onSubmit={handleSubmit}
                onCancel={() => setFormState(undefined)}
              />
            ) : null}

            {actionError ? (
              <div
                role="alert"
                className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              >
                {actionError}
              </div>
            ) : null}

            {items.length === 0 ? (
              <WatchlistEmptyState
                isImporting={isImporting}
                onAdd={openCreateForm}
                onImport={() => void handleImport()}
              />
            ) : (
              <WatchlistTable
                items={items}
                deletingIds={deletingIds}
                togglingIds={togglingIds}
                savingId={savingId}
                onEdit={openEditForm}
                onToggleActive={handleToggleActive}
                onDelete={handleDelete}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}

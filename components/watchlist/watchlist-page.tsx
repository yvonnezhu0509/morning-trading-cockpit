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
import { useVisibilityAutoRefresh } from "@/hooks/use-visibility-auto-refresh";
import {
  MAX_WATCHLIST_QUOTE_BATCH,
  WATCHLIST_AUTO_REFRESH_MS,
} from "@/lib/live-quotes/constants";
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
import { requestWatchlistQuotes } from "@/lib/watchlist/quote-client";
import {
  markWatchlistQuoteFailures,
  mergeWatchlistQuoteResults,
  type WatchlistQuoteState,
} from "@/lib/watchlist/quote-state";
import type { WatchlistItem, WatchlistItemInput } from "@/types/watchlist";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey, TranslationValues } from "@/i18n/get-dictionary";

type MessageDescriptor = {
  key: TranslationKey;
  values?: TranslationValues;
};

type FormState =
  | { mode: "create" }
  | { mode: "edit"; item: WatchlistItem };

function getFriendlyError(
  error: unknown,
  fallback: TranslationKey,
): MessageDescriptor {
  return {
    key:
      error instanceof WatchlistError
        ? ERROR_TRANSLATION_KEYS[error.code]
        : fallback,
  };
}

function removePendingId(current: Set<string>, id: string): Set<string> {
  const next = new Set(current);
  next.delete(id);
  return next;
}

export function WatchlistPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<MessageDescriptor>();
  const [successMessage, setSuccessMessage] = useState<MessageDescriptor>();
  const [actionError, setActionError] = useState<MessageDescriptor>();
  const [formState, setFormState] = useState<FormState>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
  const [visibleTickers, setVisibleTickers] = useState<string[]>([]);
  const [quoteState, setQuoteState] = useState<WatchlistQuoteState>(() => ({
    quotesByTicker: {},
    failedTickers: new Set(),
  }));
  const [isRefreshingQuotes, setIsRefreshingQuotes] = useState(false);
  const loadingRef = useRef(false);
  const initialLoadStartedRef = useRef(false);
  const quoteControllerRef = useRef<AbortController | undefined>(undefined);
  const quoteRequestIdRef = useRef(0);
  const quoteRequestKeyRef = useRef<string | undefined>(undefined);
  const unmountAbortTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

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
      setLoadError(getFriendlyError(error, "error.LOAD_FAILED"));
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
      { labelKey: "watchlist.stats.all" as const, value: items.length },
      { labelKey: "watchlist.stats.priorityA" as const, value: items.filter((item) => item.priority === "A").length },
      { labelKey: "watchlist.stats.active" as const, value: items.filter((item) => item.active).length },
      { labelKey: "watchlist.stats.sectors" as const, value: new Set(items.map((item) => item.sector)).size },
    ],
    [items],
  );

  const autoRefreshTickers = useMemo(() => {
    const visible = new Set(visibleTickers);
    return items
      .filter((item) => item.active && visible.has(item.ticker))
      .slice(0, MAX_WATCHLIST_QUOTE_BATCH)
      .map((item) => item.ticker);
  }, [items, visibleTickers]);
  const autoRefreshKey = autoRefreshTickers.join("|");

  const refreshVisibleQuotes = useCallback(async () => {
    if (!autoRefreshKey) return;
    if (
      quoteControllerRef.current &&
      quoteRequestKeyRef.current === autoRefreshKey
    ) return;
    const requestedTickers = autoRefreshKey.split("|");
    const requestId = ++quoteRequestIdRef.current;
    if (
      quoteControllerRef.current &&
      quoteRequestKeyRef.current !== autoRefreshKey
    ) quoteControllerRef.current.abort();
    const controller = new AbortController();
    quoteControllerRef.current = controller;
    quoteRequestKeyRef.current = autoRefreshKey;
    setIsRefreshingQuotes(true);
    try {
      const result = await requestWatchlistQuotes({
        tickers: requestedTickers,
        signal: controller.signal,
      });
      if (requestId !== quoteRequestIdRef.current) return;
      setQuoteState((current) => mergeWatchlistQuoteResults(
        current,
        requestedTickers,
        result.quotes,
      ));
    } catch (error) {
      if (requestId !== quoteRequestIdRef.current || (error instanceof Error && error.name === "AbortError")) return;
      setQuoteState((current) => markWatchlistQuoteFailures(current, requestedTickers));
    } finally {
      if (requestId === quoteRequestIdRef.current) {
        quoteControllerRef.current = undefined;
        quoteRequestKeyRef.current = undefined;
        setIsRefreshingQuotes(false);
      }
    }
  }, [autoRefreshKey]);

  useEffect(() => {
    if (
      autoRefreshKey &&
      quoteControllerRef.current &&
      quoteRequestKeyRef.current !== autoRefreshKey
    ) {
      quoteRequestIdRef.current += 1;
      quoteControllerRef.current.abort();
      quoteControllerRef.current = undefined;
      quoteRequestKeyRef.current = undefined;
      setIsRefreshingQuotes(false);
    }
  }, [autoRefreshKey]);

  useEffect(() => {
    if (unmountAbortTimerRef.current !== undefined) {
      clearTimeout(unmountAbortTimerRef.current);
      unmountAbortTimerRef.current = undefined;
    }
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        quoteRequestIdRef.current += 1;
        quoteControllerRef.current?.abort();
        quoteControllerRef.current = undefined;
        quoteRequestKeyRef.current = undefined;
        setIsRefreshingQuotes(false);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      unmountAbortTimerRef.current = setTimeout(() => {
        quoteRequestIdRef.current += 1;
        quoteControllerRef.current?.abort();
        quoteControllerRef.current = undefined;
        quoteRequestKeyRef.current = undefined;
      }, 0);
    };
  }, []);

  useVisibilityAutoRefresh(
    refreshVisibleQuotes,
    WATCHLIST_AUTO_REFRESH_MS,
    autoRefreshKey,
    { preserveKeyCadence: true },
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
      return { success: false, errorCode: "CREATE_FAILED" };
    }

    setIsSubmitting(true);
    setSuccessMessage(undefined);
    setActionError(undefined);

    try {
      if (formState.mode === "create") {
        const createdItem = await createWatchlistItem(input);
        setItems((current) => sortWatchlistItems([createdItem, ...current]));
        setSuccessMessage({
          key: "watchlist.notice.created",
          values: { ticker: createdItem.ticker },
        });
      } else {
        const updatedItem = await updateWatchlistItem(formState.item.id, input);
        setItems((current) =>
          sortWatchlistItems(
            current.map((item) => (item.id === updatedItem.id ? updatedItem : item)),
          ),
        );
        setSuccessMessage({
          key: "watchlist.notice.updated",
          values: { ticker: updatedItem.ticker },
        });
      }

      setFormState(undefined);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        errorCode:
          error instanceof WatchlistError
            ? error.code
            : formState.mode === "create"
              ? "CREATE_FAILED"
              : "UPDATE_FAILED",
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
      setActionError(getFriendlyError(error, "watchlist.error.toggleRestore"));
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
        item
          ? { key: "watchlist.notice.deleted", values: { ticker: item.ticker } }
          : { key: "watchlist.notice.deletedFallback" },
      );
    } catch (error) {
      setActionError(getFriendlyError(error, "watchlist.error.deleteKeep"));
    } finally {
      setDeletingIds((current) => removePendingId(current, id));
    }
  };

  const handleImport = async () => {
    if (isImporting) {
      return;
    }

    const confirmed = window.confirm(t("watchlist.importConfirm"));
    if (!confirmed) {
      return;
    }

    setIsImporting(true);
    setSuccessMessage(undefined);
    setActionError(undefined);

    try {
      const result = await createStarterWatchlist();
      setItems((current) => sortWatchlistItems([...result.createdItems, ...current]));
      setSuccessMessage({
        key: "watchlist.importResult",
        values: { added: result.addedCount, skipped: result.skippedCount },
      });
    } catch (error) {
      setActionError(getFriendlyError(error, "error.CREATE_FAILED"));
    } finally {
      setIsImporting(false);
    }
  };

  const savingId =
    isSubmitting && formState?.mode === "edit" ? formState.item.id : undefined;

  return (
    <>
      <PageHeader
        title={t("watchlist.title")}
        description={t("watchlist.description")}
        action={
          <button
            type="button"
            onClick={openCreateForm}
            disabled={isLoading || Boolean(loadError) || isImporting}
            className="inline-flex w-fit items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            {t("watchlist.addStock")}
          </button>
        }
      />

      <div className="min-w-0 space-y-6 p-5 sm:p-8 lg:p-10">
        {successMessage ? (
          <div
            role="status"
            className="rounded-lg border border-teal-200 bg-white px-4 py-3 text-sm text-teal-800"
          >
            {t(successMessage.key, successMessage.values)}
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
                {t("watchlist.loading")}
              </p>
            </div>
          </section>
        ) : loadError ? (
          <section
            className="rounded-2xl border border-amber-200 bg-white px-6 py-10 text-center"
            role="alert"
          >
            <h2 className="text-base font-semibold text-slate-950">{t("watchlist.loadFailedTitle")}</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
              {t(loadError.key, loadError.values)}
            </p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
            >
              <RefreshCw aria-hidden="true" className="size-4" strokeWidth={1.8} />
              {t("watchlist.retryLoad")}
            </button>
          </section>
        ) : (
          <>
            <section aria-label={t("watchlist.statsAria")} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {stats.map((stat) => (
                <div key={stat.labelKey} className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-5">
                  <p className="text-xs font-medium text-slate-500">{t(stat.labelKey)}</p>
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
                {t(actionError.key, actionError.values)}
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
                quotesByTicker={quoteState.quotesByTicker}
                failedTickers={quoteState.failedTickers}
                isRefreshingQuotes={isRefreshingQuotes}
                deletingIds={deletingIds}
                togglingIds={togglingIds}
                savingId={savingId}
                onVisibleTickersChange={setVisibleTickers}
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

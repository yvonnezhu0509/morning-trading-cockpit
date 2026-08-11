"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Building2, LoaderCircle, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/page-header";
import { StockDetailChart } from "@/components/stock-detail/stock-detail-chart";
import { StockDetailQuoteSummary } from "@/components/stock-detail/stock-detail-quote-summary";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import { getStockDetailHref } from "@/lib/stock-detail/navigation";
import { isValidTicker, normalizeTicker, WATCHLIST_SECTOR_LABEL_KEYS } from "@/lib/watchlist";
import {
  listWatchlistItems,
  WatchlistError,
} from "@/lib/watchlist-supabase";
import type { WatchlistItem } from "@/types/watchlist";

function initialSelection(value: string | undefined): string {
  const ticker = normalizeTicker(value ?? "");
  return ticker && isValidTicker(ticker) ? ticker : "";
}

function loadErrorKey(error: unknown): TranslationKey {
  return error instanceof WatchlistError
    ? ERROR_TRANSLATION_KEYS[error.code]
    : "error.LOAD_FAILED";
}

export function StockDetailPage({ initialTicker }: { initialTicker?: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [selectedTicker, setSelectedTicker] = useState(() =>
    initialSelection(initialTicker),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [errorKey, setErrorKey] = useState<TranslationKey>();
  const loadingRef = useRef(false);
  const initialLoadStartedRef = useRef(false);

  const loadWatchlist = useCallback(async () => {
    if (loadingRef.current) {
      return;
    }

    loadingRef.current = true;
    setIsLoading(true);
    setErrorKey(undefined);

    try {
      const nextItems = await listWatchlistItems();
      setItems(nextItems);
      setSelectedTicker(
        (current) =>
          current ||
          nextItems.find((item) => item.active)?.ticker ||
          nextItems[0]?.ticker ||
          "",
      );
    } catch (error) {
      setErrorKey(loadErrorKey(error));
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
    void loadWatchlist();
  }, [loadWatchlist]);

  const selectedItem = useMemo(
    () => items.find((item) => item.ticker === selectedTicker),
    [items, selectedTicker],
  );
  const hasCustomSelection = Boolean(
    selectedTicker && !items.some((item) => item.ticker === selectedTicker),
  );

  return (
    <>
      <PageHeader
        title={t("nav.stockDetail")}
        description={t("stockDetail.description")}
      />
      <div className="space-y-5 p-4 sm:p-8 lg:p-10">
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1">
              <label
                htmlFor="stock-detail-ticker"
                className="text-sm font-medium text-slate-700"
              >
                {t("stockDetail.selectStock")}
              </label>
              <select
                id="stock-detail-ticker"
                value={selectedTicker}
                onChange={(event) =>
                  router.push(getStockDetailHref(event.target.value))
                }
                disabled={isLoading && items.length === 0}
                className="mt-2 block w-full max-w-xl min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-100 disabled:cursor-wait disabled:bg-slate-50"
              >
                <option value="" disabled>
                  {t("stockDetail.selectPlaceholder")}
                </option>
                {hasCustomSelection ? (
                  <option value={selectedTicker}>{selectedTicker}</option>
                ) : null}
                {items.map((item) => (
                  <option key={item.id} value={item.ticker}>
                    {item.ticker}
                    {item.companyName ? ` — ${item.companyName}` : ""}
                  </option>
                ))}
              </select>
              {isLoading ? (
                <p role="status" className="mt-2 flex items-center gap-2 text-xs text-slate-500">
                  <LoaderCircle className="size-3.5 animate-spin text-teal-700" aria-hidden="true" />
                  {t("watchlist.loading")}
                </p>
              ) : null}
            </div>

            {selectedTicker ? (
              <div className="min-w-0 lg:text-right">
                <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                  <h2 className="text-2xl font-semibold tracking-[-0.03em] text-slate-950">
                    {selectedTicker}
                  </h2>
                  {selectedItem ? (
                    <>
                      <span className="rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-700">
                        {t("watchlist.table.priorityGrade", {
                          priority: selectedItem.priority,
                        })}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                        {t(
                          selectedItem.active
                            ? "watchlist.table.active"
                            : "watchlist.table.inactive",
                        )}
                      </span>
                    </>
                  ) : null}
                </div>
                <p className="mt-1 break-words text-sm text-slate-600">
                  {selectedItem?.companyName || t("stockDetail.companyUnavailable")}
                </p>
                {selectedItem ? (
                  <p className="mt-1 text-xs text-slate-500">
                    {t(WATCHLIST_SECTOR_LABEL_KEYS[selectedItem.sector])}
                    {selectedItem.theme ? ` · ${selectedItem.theme}` : ""}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>

        {errorKey ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"
          >
            <p>{t(errorKey)}</p>
            <button
              type="button"
              onClick={() => void loadWatchlist()}
              disabled={isLoading}
              className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-medium hover:bg-rose-100 disabled:opacity-60"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              {t("common.retry")}
            </button>
          </div>
        ) : null}

        {!selectedTicker && !isLoading && !errorKey ? (
          <section className="flex min-h-48 items-center rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Building2 className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-slate-950">
                  {t("stockDetail.emptyTitle")}
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  {t("stockDetail.emptyDescription")}
                </p>
              </div>
            </div>
          </section>
        ) : null}

        {selectedTicker ? (
          <>
            <StockDetailQuoteSummary key={`quote-${selectedTicker}`} ticker={selectedTicker} />
            <StockDetailChart key={selectedTicker} ticker={selectedTicker} />
          </>
        ) : null}
      </div>
    </>
  );
}

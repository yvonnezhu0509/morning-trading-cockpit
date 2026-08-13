"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, LoaderCircle, Newspaper } from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import { NewsAiAnalysis } from "@/components/news/news-ai-analysis";
import { NewsAiBatchControls } from "@/components/news/news-ai-batch-controls";
import { NewsFilters } from "@/components/news/news-filters";
import { NewsPagination } from "@/components/news/news-pagination";
import { useTranslation } from "@/hooks/use-translation";
import {
  indexNewsAiBatchResults,
  type NewsAiBatchCardUpdate,
} from "@/lib/ai-news-analysis/batch-ui";
import type { NewsAiBatchClientResult } from "@/lib/ai-news-analysis/batch-client";
import type { AppErrorCode } from "@/lib/app-errors";
import { isSafeNewsUrl } from "@/lib/news/news-normalization";
import {
  formatPacificNewsDateTime,
  getNewsItemIdsForRequest,
  getNewsResultForRequest,
  type KeyedNewsPageResult,
} from "@/lib/news/news-list-view";
import { listRecentNewsItems, NewsClientError } from "@/lib/news/news-supabase-client";
import type { NewsPageQuery, NewsPageResult, NewsPageSize } from "@/types/news";

const DEFAULT_PAGE_SIZE: NewsPageSize = 10;
const EMPTY_RESULT: NewsPageResult = {
  items: [],
  totalCount: 0,
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  totalPages: 0,
};

type RequestError = { requestKey: string; code: AppErrorCode };
type BatchActivity = { pageIdentity: string; isBusy: boolean };
type BatchUpdates = {
  pageIdentity: string;
  updates: Record<string, NewsAiBatchCardUpdate>;
};

export function RecentNewsList({
  refreshKey,
  onAnalysisSaved,
}: {
  refreshKey: number;
  onAnalysisSaved: () => void;
}) {
  const { locale, t } = useTranslation();
  const headingRef = useRef<HTMLDivElement>(null);
  const requestIdRef = useRef(0);
  const scrollAfterLoadRef = useRef(false);
  const [tickerInput, setTickerInput] = useState("");
  const [sourceInput, setSourceInput] = useState("");
  const [tickerFilter, setTickerFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [onlyCurrentDate, setOnlyCurrentDate] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<NewsPageSize>(DEFAULT_PAGE_SIZE);
  const [retryNonce, setRetryNonce] = useState(0);
  const [keyedResult, setKeyedResult] = useState<KeyedNewsPageResult>();
  const [requestError, setRequestError] = useState<RequestError>();
  const [batchActivity, setBatchActivity] = useState<BatchActivity>();
  const [storedBatchUpdates, setStoredBatchUpdates] = useState<BatchUpdates>();
  const [activeItemRequests, setActiveItemRequests] = useState<Set<string>>(
    () => new Set(),
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setTickerFilter(tickerInput.trim().toUpperCase());
      setSourceFilter(sourceInput.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [sourceInput, tickerInput]);

  const requestKey = JSON.stringify({
    page,
    pageSize,
    tickerFilter,
    sourceFilter,
    onlyCurrentDate,
    refreshKey,
    retryNonce,
  });
  const result = getNewsResultForRequest(keyedResult, requestKey) ?? {
    ...EMPTY_RESULT,
    page,
    pageSize,
  };
  const visibleError = requestError?.requestKey === requestKey ? requestError.code : undefined;
  const isLoading = keyedResult?.requestKey !== requestKey && !visibleError;

  useEffect(() => {
    if (keyedResult?.requestKey === requestKey || requestError?.requestKey === requestKey) return;
    const requestId = ++requestIdRef.current;
    const query: NewsPageQuery = {
      page,
      pageSize,
      tickerFilter,
      sourceFilter,
      onlyCurrentPacificDate: onlyCurrentDate,
    };
    const shouldScroll = scrollAfterLoadRef.current;
    scrollAfterLoadRef.current = false;

    void listRecentNewsItems(query)
      .then((nextResult) => {
        if (requestId !== requestIdRef.current) return;
        setKeyedResult({ requestKey, result: nextResult });
        setRequestError(undefined);
        if (shouldScroll) {
          window.requestAnimationFrame(() => {
            headingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          });
        }
      })
      .catch((error: unknown) => {
        if (requestId !== requestIdRef.current) return;
        setRequestError({
          requestKey,
          code: error instanceof NewsClientError ? error.code : "NEWS_PAGINATION_FAILED",
        });
      });
  }, [keyedResult?.requestKey, onlyCurrentDate, page, pageSize, requestError?.requestKey, requestKey, sourceFilter, tickerFilter]);

  const formatPublishedAt = useMemo(
    () => (publishedAt: string) => formatPacificNewsDateTime(publishedAt, locale),
    [locale],
  );
  const hasFilters = Boolean(tickerInput || sourceInput || onlyCurrentDate);
  const newsItemIds = getNewsItemIdsForRequest(keyedResult, requestKey);
  const batchPageIdentity = JSON.stringify({
    requestKey,
    tickerInput,
    sourceInput,
    newsItemIds,
  });
  const batchBusy =
    batchActivity?.pageIdentity === batchPageIdentity && batchActivity.isBusy;
  const batchUpdates =
    storedBatchUpdates?.pageIdentity === batchPageIdentity
      ? storedBatchUpdates.updates
      : {};

  const handleItemBusyChange = useCallback(
    (newsItemId: string, isBusy: boolean) => {
      setActiveItemRequests((current) => {
        const next = new Set(current);
        if (isBusy) next.add(newsItemId);
        else next.delete(newsItemId);
        return next;
      });
    },
    [],
  );
  const handleBatchResults = useCallback(
    (results: NewsAiBatchClientResult[], revision: number) => {
      setStoredBatchUpdates({
        pageIdentity: batchPageIdentity,
        updates: indexNewsAiBatchResults(results, revision),
      });
      onAnalysisSaved();
    },
    [batchPageIdentity, onAnalysisSaved],
  );
  const handleBatchBusyChange = useCallback(
    (isBusy: boolean) => {
      setBatchActivity({ pageIdentity: batchPageIdentity, isBusy });
    },
    [batchPageIdentity],
  );

  function changePage(nextPage: number) {
    if (nextPage < 1 || (result.totalPages > 0 && nextPage > result.totalPages)) return;
    scrollAfterLoadRef.current = true;
    if (nextPage === page) setRetryNonce((current) => current + 1);
    else setPage(nextPage);
  }

  function changePageSize(nextPageSize: NewsPageSize) {
    setPageSize(nextPageSize);
    setPage(1);
  }

  function changeCurrentDate(value: boolean) {
    setOnlyCurrentDate(value);
    setPage(1);
  }

  function clearFilters() {
    setTickerInput("");
    setSourceInput("");
    setTickerFilter("");
    setSourceFilter("");
    setOnlyCurrentDate(false);
    setPage(1);
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white" aria-busy={isLoading}>
      <div ref={headingRef} className="scroll-mt-5 border-b border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Newspaper className="size-5" aria-hidden="true" /></span>
            <div className="min-w-0"><h2 className="text-lg font-semibold text-slate-950">{t("news.list.title")}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{t("news.list.description")}</p></div>
          </div>
          <NewsAiBatchControls
            key={batchPageIdentity}
            pageIdentity={batchPageIdentity}
            newsItemIds={newsItemIds}
            isPageLoading={isLoading}
            hasActiveItemRequest={activeItemRequests.size > 0}
            onBusyChange={handleBatchBusyChange}
            onResults={handleBatchResults}
          />
        </div>
        <div className="mt-5"><NewsFilters ticker={tickerInput} source={sourceInput} onlyCurrentDate={onlyCurrentDate} hasFilters={hasFilters} onTickerChange={setTickerInput} onSourceChange={setSourceInput} onCurrentDateChange={changeCurrentDate} onClear={clearFilters} /></div>
      </div>

      {isLoading ? (
        <div className="flex min-h-52 items-center justify-center px-5 py-12 text-sm text-slate-500"><LoaderCircle className="mr-2 size-5 animate-spin text-teal-700" aria-hidden="true" />{t("news.pagination.loading")}</div>
      ) : result.items.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-slate-500">{hasFilters ? t("news.list.noResults") : t("news.list.empty")}</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {result.items.map((item) => (
            <article key={item.id} className="px-5 py-5 sm:px-6">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500"><span className="font-medium text-slate-700">{item.sourceName}</span><span aria-hidden="true">·</span><time dateTime={item.publishedAt}>{formatPublishedAt(item.publishedAt)}</time><span aria-hidden="true">·</span><span>Finnhub</span></div>
                  <h3 className="mt-2 text-base font-semibold leading-6 text-slate-950">{item.title}</h3>
                  {item.summary ? <div className="mt-3"><p className="text-xs font-medium uppercase tracking-wide text-slate-400">{t("news.list.sourceSummary")}</p><p className="mt-1 line-clamp-3 text-sm leading-6 text-slate-600">{item.summary}</p></div> : null}
                  <div className="mt-3 flex flex-wrap gap-1.5" aria-label={t("news.filters.ticker")}>{item.tickers.map((value) => <StockTickerLink key={value} ticker={value} className="rounded-md bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800" />)}</div>
                </div>
                {isSafeNewsUrl(item.url) ? <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-900">{t("news.list.original")}<ArrowUpRight className="size-4" aria-hidden="true" /></a> : null}
              </div>
              <NewsAiAnalysis
                newsItemId={item.id}
                batchBusy={batchBusy}
                batchUpdate={batchUpdates[item.id]}
                onItemBusyChange={handleItemBusyChange}
                onAnalysisSaved={onAnalysisSaved}
              />
            </article>
          ))}
        </div>
      )}

      <NewsPagination result={result} isLoading={isLoading} errorCode={visibleError} onPageChange={changePage} onPageSizeChange={changePageSize} onRetry={() => setRetryNonce((current) => current + 1)} />
    </section>
  );
}

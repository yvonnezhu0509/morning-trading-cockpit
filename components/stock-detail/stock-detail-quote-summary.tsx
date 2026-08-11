"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, CircleMinus, Clock3, LoaderCircle, RefreshCw } from "lucide-react";
import { useFreshnessClock } from "@/hooks/use-freshness-clock";
import { useTranslation } from "@/hooks/use-translation";
import { useVisibilityAutoRefresh } from "@/hooks/use-visibility-auto-refresh";
import { STOCK_DETAIL_AUTO_REFRESH_MS } from "@/lib/live-quotes/constants";
import { isLiveQuoteStale } from "@/lib/live-quotes/freshness";
import { requestStockDetailQuote } from "@/lib/stock-detail/quote-client";
import type { LiveQuote } from "@/types/live-quote";

export function StockDetailQuoteSummary({ ticker }: { ticker: string }) {
  const { locale, t } = useTranslation();
  const [quote, setQuote] = useState<LiveQuote>();
  const [isLoading, setIsLoading] = useState(true);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const quoteRef = useRef<LiveQuote | undefined>(undefined);
  const controllerRef = useRef<AbortController | undefined>(undefined);
  const requestIdRef = useRef(0);
  const now = useFreshnessClock();

  const load = useCallback(async (force = false) => {
    const requestId = ++requestIdRef.current;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    if (!quoteRef.current) setIsLoading(true);
    setRefreshFailed(false);
    try {
      const nextQuote = await requestStockDetailQuote({ ticker, force, signal: controller.signal });
      if (requestId !== requestIdRef.current) return;
      if (quoteRef.current?.status === "available" && nextQuote.status !== "available") {
        setRefreshFailed(true);
        return;
      }
      quoteRef.current = nextQuote;
      setQuote(nextQuote);
    } catch (error) {
      if (requestId !== requestIdRef.current || (error instanceof Error && error.name === "AbortError")) return;
      setRefreshFailed(true);
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
        controllerRef.current = undefined;
      }
    }
  }, [ticker]);

  useVisibilityAutoRefresh(
    useCallback(() => load(false), [load]),
    STOCK_DETAIL_AUTO_REFRESH_MS,
    ticker,
  );

  useEffect(() => () => {
    requestIdRef.current += 1;
    controllerRef.current?.abort();
  }, [ticker]);

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "medium" }),
    [locale],
  );
  const isStale = quote?.status === "available" && isLiveQuoteStale(
    quote.providerTimestamp,
    new Date(now),
  );

  if (!quote && isLoading) {
    return (
      <section aria-label={t("stockDetail.quote.title")} className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <p role="status" className="flex items-center gap-2 text-sm text-slate-500">
          <LoaderCircle className="size-4 animate-spin text-teal-700" aria-hidden="true" />
          {t("stockDetail.quote.loading")}
        </p>
      </section>
    );
  }

  if (!quote || quote.status !== "available" || quote.price === null) {
    return (
      <section aria-labelledby="stock-detail-quote-title" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <QuoteHeader ticker={ticker} isLoading={isLoading} onRefresh={() => void load(true)} />
        <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
          <p className="flex items-center gap-2 font-medium text-slate-700">
            <CircleMinus className="size-4 text-slate-400" aria-hidden="true" />
            {t("liveQuotes.unavailable")}
          </p>
          {refreshFailed ? <p className="mt-2 text-xs text-amber-700">{t("liveQuotes.refreshFailed")}</p> : null}
        </div>
      </section>
    );
  }

  const direction = (quote.changePercent ?? 0) > 0 ? "positive" : (quote.changePercent ?? 0) < 0 ? "negative" : "neutral";
  const DirectionIcon = direction === "positive" ? ArrowUp : direction === "negative" ? ArrowDown : CircleMinus;
  const directionClass = direction === "positive" ? "text-sky-700" : direction === "negative" ? "text-amber-800" : "text-slate-600";

  return (
    <section aria-labelledby="stock-detail-quote-title" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <QuoteHeader ticker={ticker} isLoading={isLoading} onRefresh={() => void load(true)} />
      <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-2">
        <p className="text-3xl font-semibold tracking-[-0.03em] tabular-nums text-slate-950">
          {formatPrice(quote.price, locale)}
        </p>
        {quote.change !== null && quote.changePercent !== null ? (
          <p className={`mb-1 flex items-center gap-1 text-sm font-semibold tabular-nums ${directionClass}`}>
            <DirectionIcon className="size-4" aria-hidden="true" />
            {formatSigned(quote.change, locale)} ({formatPercent(quote.changePercent, locale)})
          </p>
        ) : null}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
        <QuoteValue label={t("marketContext.open")} value={formatNullablePrice(quote.open, locale)} />
        <QuoteValue label={t("marketContext.high")} value={formatNullablePrice(quote.high, locale)} />
        <QuoteValue label={t("marketContext.low")} value={formatNullablePrice(quote.low, locale)} />
        <QuoteValue label={t("marketContext.previousClose")} value={formatNullablePrice(quote.previousClose, locale)} />
      </dl>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
        <p className="inline-flex items-center gap-1.5">
          <Clock3 className="size-3.5" aria-hidden="true" />
          {t("liveQuotes.lastMarketUpdate")}: {quote.providerTimestamp ? (
            <time dateTime={quote.providerTimestamp}>{dateFormatter.format(new Date(quote.providerTimestamp))}</time>
          ) : "—"}
        </p>
        {isStale ? <span className="rounded-md bg-amber-50 px-2 py-1 font-medium text-amber-800">{t("liveQuotes.stale")} · {t("liveQuotes.staleHelp")}</span> : null}
        {refreshFailed ? <span className="font-medium text-amber-700">{t("liveQuotes.refreshFailed")}</span> : null}
      </div>
    </section>
  );
}

function QuoteHeader({ ticker, isLoading, onRefresh }: { ticker: string; isLoading: boolean; onRefresh: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 id="stock-detail-quote-title" className="text-base font-semibold text-slate-950">{t("stockDetail.quote.title")}</h2>
        <p className="mt-1 text-xs text-slate-500">{ticker} · {t("liveQuotes.autoRefresh")}</p>
      </div>
      <button type="button" onClick={onRefresh} disabled={isLoading} aria-label={t("marketContext.refresh")} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-teal-700 hover:bg-teal-50 disabled:opacity-60">
        {isLoading ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-3.5" aria-hidden="true" />}
        {t(isLoading ? "marketContext.refreshing" : "marketContext.refresh")}
      </button>
    </div>
  );
}

function QuoteValue({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 text-sm font-medium tabular-nums text-slate-800">{value}</dd></div>;
}

function formatPrice(value: number, locale: "en-US" | "zh-CN"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function formatNullablePrice(value: number | null, locale: "en-US" | "zh-CN"): string {
  return value === null ? "—" : formatPrice(value, locale);
}

function formatSigned(value: number, locale: "en-US" | "zh-CN"): string {
  return new Intl.NumberFormat(locale, { signDisplay: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

function formatPercent(value: number, locale: "en-US" | "zh-CN"): string {
  return `${new Intl.NumberFormat(locale, { signDisplay: "always", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}%`;
}

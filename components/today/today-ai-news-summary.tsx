"use client";

import Link from "next/link";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import { TodaySectionHeader } from "@/components/today/today-section-header";
import { useTranslation } from "@/hooks/use-translation";
import type {
  TodayAiInsightsData,
  TodaySectionState,
} from "@/hooks/use-today-dashboard-data";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import {
  formatAiNewsDirection,
  formatAiNewsVolatility,
} from "@/lib/ai-news-analysis/ui-formatters";
import { isSafeNewsUrl } from "@/lib/news/news-normalization";
import type { AiNewsTopEvent } from "@/types/ai-news-analysis";

export function TodayAiNewsSummary({
  state,
  onRetry,
}: {
  state: TodaySectionState<TodayAiInsightsData>;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="today-insights-heading" className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <TodaySectionHeader
        id="today-insights-heading"
        title={t("today.insights.title")}
        href="/news"
        actionLabel={t("today.insights.viewAll")}
      />

      {state.status === "loading" ? (
        <InsightsSkeleton />
      ) : state.status === "error" ? (
        <InsightsError
          message={t(ERROR_TRANSLATION_KEYS[state.errorCode])}
          onRetry={onRetry}
        />
      ) : state.data.topEvents.length === 0 ? (
        <InsightsEmpty />
      ) : (
        <div className="divide-y divide-slate-100 px-5 sm:px-6">
          {state.data.topEvents.map((event) => (
            <InsightEvent key={event.analysisId} event={event} />
          ))}
        </div>
      )}
    </section>
  );
}

function InsightEvent({ event }: { event: AiNewsTopEvent }) {
  const { dictionary, t } = useTranslation();
  const directionClass = event.direction === "bullish"
    ? "bg-sky-50 text-sky-700"
    : event.direction === "bearish"
      ? "bg-rose-50 text-rose-700"
      : event.direction === "mixed"
        ? "bg-amber-50 text-amber-800"
        : "bg-slate-100 text-slate-600";

  return (
    <article className="min-w-0 py-4 first:pt-5 last:pb-5">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="rounded-md bg-teal-50 px-2 py-1 text-[11px] font-semibold tabular-nums text-teal-800">
          {t("today.insights.importance", { score: event.importanceScore })}
        </span>
        <span className={`rounded-md px-2 py-1 text-[11px] font-medium ${directionClass}`}>
          {formatAiNewsDirection(event.direction, dictionary)}
        </span>
        <span className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600">
          {formatAiNewsVolatility(event.expectedVolatility, dictionary)}
        </span>
      </div>

      <p className="mt-2.5 line-clamp-3 text-sm font-medium leading-6 text-slate-800">
        {event.summary}
      </p>

      <div className="mt-2.5 flex min-w-0 items-start gap-1.5">
        {event.url && isSafeNewsUrl(event.url) ? (
          <a
            href={event.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("today.openArticleAria", { title: event.title })}
            className="inline-flex min-w-0 items-start gap-1.5 text-xs font-medium leading-5 text-teal-800 hover:text-teal-950"
          >
            <span className="line-clamp-2 [overflow-wrap:anywhere]">{event.title}</span>
            <ArrowUpRight aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          </a>
        ) : (
          <p className="line-clamp-2 text-xs font-medium leading-5 text-slate-600 [overflow-wrap:anywhere]">
            {event.title}
          </p>
        )}
      </div>

      {event.affectedTickers.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {event.affectedTickers.slice(0, 3).map((ticker) => (
            <StockTickerLink
              key={ticker}
              ticker={ticker}
              className="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700"
            />
          ))}
        </div>
      ) : null}
    </article>
  );
}

function InsightsEmpty() {
  const { t } = useTranslation();
  return (
    <div className="px-5 py-10 text-center sm:px-6">
      <h3 className="text-base font-semibold text-slate-950">{t("today.insights.emptyTitle")}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        {t("today.insights.emptyDescription")}
      </p>
      <Link href="/news" className="mt-4 inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-teal-800 hover:bg-teal-50">
        {t("today.insights.openNews")}
      </Link>
    </div>
  );
}

function InsightsSkeleton() {
  return (
    <div className="space-y-3 p-5 sm:p-6" aria-hidden="true">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="h-28 animate-pulse rounded-xl bg-slate-100" />
      ))}
    </div>
  );
}

function InsightsError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="px-5 py-10 text-center sm:px-6">
      <p className="text-sm text-rose-700">{message}</p>
      <button type="button" onClick={onRetry} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-teal-800 hover:bg-teal-50">
        <RefreshCw aria-hidden="true" className="size-4" />
        {t("common.retry")}
      </button>
    </div>
  );
}

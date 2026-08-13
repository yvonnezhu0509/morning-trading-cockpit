"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowUpRight, RefreshCw } from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import { TodaySectionHeader } from "@/components/today/today-section-header";
import { useTranslation } from "@/hooks/use-translation";
import type {
  TodayRecentNewsData,
  TodaySectionState,
} from "@/hooks/use-today-dashboard-data";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import { isSafeNewsUrl } from "@/lib/news/news-normalization";
import { PACIFIC_TIME_ZONE } from "@/lib/pacific-date";
import type { NewsItem } from "@/types/news";

export function TodayRecentNews({
  state,
  onRetry,
}: {
  state: TodaySectionState<TodayRecentNewsData>;
  onRetry: () => void;
}) {
  const { locale, t } = useTranslation();
  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: PACIFIC_TIME_ZONE,
      timeZoneName: "short",
    }),
    [locale],
  );

  return (
    <section aria-labelledby="today-recent-news-heading" className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <TodaySectionHeader
        id="today-recent-news-heading"
        title={t("today.recentNews.title")}
        href="/news"
        actionLabel={t("today.recentNews.viewAll")}
      />

      {state.status === "loading" ? (
        <RecentNewsSkeleton />
      ) : state.status === "error" ? (
        <RecentNewsError
          message={t(ERROR_TRANSLATION_KEYS[state.errorCode])}
          onRetry={onRetry}
        />
      ) : state.data.items.length === 0 ? (
        <RecentNewsEmpty />
      ) : (
        <div className="divide-y divide-slate-100">
          {state.data.items.map((item) => (
            <RecentNewsItem
              key={item.id}
              item={item}
              formattedDate={dateFormatter.format(new Date(item.publishedAt))}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function RecentNewsItem({
  item,
  formattedDate,
}: {
  item: NewsItem;
  formattedDate: string;
}) {
  const { t } = useTranslation();
  const title = isSafeNewsUrl(item.url) ? (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("today.openArticleAria", { title: item.title })}
      className="inline-flex min-w-0 items-start gap-1.5 text-slate-900 hover:text-teal-800"
    >
      <span className="line-clamp-2 [overflow-wrap:anywhere]">{item.title}</span>
      <ArrowUpRight aria-hidden="true" className="mt-1 size-3.5 shrink-0" />
    </a>
  ) : (
    <span className="line-clamp-2 [overflow-wrap:anywhere]">{item.title}</span>
  );

  return (
    <article className="grid min-w-0 gap-3 px-5 py-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-6">
      <div className="min-w-0">
        <h3 className="text-sm font-semibold leading-6 text-slate-900">{title}</h3>
        <p className="mt-1 text-xs text-slate-500">
          <span className="font-medium text-slate-600">{item.sourceName}</span>
          <span aria-hidden="true"> · </span>
          <time dateTime={item.publishedAt}>{formattedDate}</time>
        </p>
      </div>
      {item.tickers.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 lg:max-w-56 lg:justify-end">
          {item.tickers.slice(0, 3).map((ticker) => (
            <StockTickerLink
              key={ticker}
              ticker={ticker}
              className="rounded-md bg-teal-50 px-2 py-1 text-[11px] font-semibold text-teal-800"
            />
          ))}
        </div>
      ) : null}
    </article>
  );
}

function RecentNewsEmpty() {
  const { t } = useTranslation();
  return (
    <div className="px-5 py-10 text-center sm:px-6">
      <h3 className="text-base font-semibold text-slate-950">{t("today.recentNews.emptyTitle")}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        {t("today.recentNews.emptyDescription")}
      </p>
      <Link href="/news" className="mt-4 inline-flex min-h-10 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-teal-800 hover:bg-teal-50">
        {t("today.recentNews.openNews")}
      </Link>
    </div>
  );
}

function RecentNewsSkeleton() {
  return (
    <div className="divide-y divide-slate-100" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="px-5 py-4 sm:px-6">
          <div className="h-4 w-4/5 animate-pulse rounded bg-slate-100" />
          <div className="mt-2 h-3 w-2/5 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

function RecentNewsError({ message, onRetry }: { message: string; onRetry: () => void }) {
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

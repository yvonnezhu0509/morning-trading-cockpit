"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Newspaper } from "lucide-react";
import { NewsFilters } from "@/components/news/news-filters";
import { useTranslation } from "@/hooks/use-translation";
import { isSafeNewsUrl } from "@/lib/news/news-normalization";
import { getPacificDate } from "@/lib/pacific-date";
import type { NewsItem } from "@/types/news";

const PAGE_SIZE = 30;

export function RecentNewsList({ items, currentPacificDate }: { items: NewsItem[]; currentPacificDate: string }) {
  const { locale, t } = useTranslation();
  const [ticker, setTicker] = useState("");
  const [source, setSource] = useState("");
  const [onlyCurrentDate, setOnlyCurrentDate] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const filteredItems = useMemo(() => {
    const tickerQuery = ticker.trim().toUpperCase();
    const sourceQuery = source.trim().toLocaleLowerCase();
    return items.filter((item) =>
      (!tickerQuery || item.tickers.some((value) => value.includes(tickerQuery))) &&
      (!sourceQuery || item.sourceName.toLocaleLowerCase().includes(sourceQuery)) &&
      (!onlyCurrentDate || getPacificDate(new Date(item.publishedAt)) === currentPacificDate),
    );
  }, [currentPacificDate, items, onlyCurrentDate, source, ticker]);

  const visibleItems = filteredItems.slice(0, visibleCount);
  const hasFilters = Boolean(ticker || source || onlyCurrentDate);
  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }),
    [locale],
  );

  function updateTicker(value: string) { setTicker(value); setVisibleCount(PAGE_SIZE); }
  function updateSource(value: string) { setSource(value); setVisibleCount(PAGE_SIZE); }
  function updateCurrentDate(value: boolean) { setOnlyCurrentDate(value); setVisibleCount(PAGE_SIZE); }
  function clearFilters() { setTicker(""); setSource(""); setOnlyCurrentDate(false); setVisibleCount(PAGE_SIZE); }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><Newspaper className="size-5" aria-hidden="true" /></span>
          <div><h2 className="text-lg font-semibold text-slate-950">{t("news.list.title")}</h2><p className="mt-1 text-sm leading-6 text-slate-500">{t("news.list.description")}</p></div>
        </div>
        {items.length ? <div className="mt-5"><NewsFilters ticker={ticker} source={source} onlyCurrentDate={onlyCurrentDate} hasFilters={hasFilters} onTickerChange={updateTicker} onSourceChange={updateSource} onCurrentDateChange={updateCurrentDate} onClear={clearFilters} /></div> : null}
      </div>

      {items.length === 0 ? <p className="px-5 py-12 text-center text-sm text-slate-500">{t("news.list.empty")}</p> : filteredItems.length === 0 ? <p className="px-5 py-12 text-center text-sm text-slate-500">{t("news.list.noResults")}</p> : (
        <>
          <p className="border-b border-slate-100 px-5 py-3 text-xs text-slate-500">{t("news.list.count", { visible: visibleItems.length, filtered: filteredItems.length })}</p>
          <div className="divide-y divide-slate-100">
            {visibleItems.map((item) => (
              <article key={item.id} className="px-5 py-5 sm:px-6">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{item.sourceName}</span><span aria-hidden="true">·</span><time dateTime={item.publishedAt}>{dateFormatter.format(new Date(item.publishedAt))}</time><span aria-hidden="true">·</span><span>Finnhub</span>
                    </div>
                    <h3 className="mt-2 text-base font-semibold leading-6 text-slate-950">{item.title}</h3>
                    {item.summary ? <div className="mt-3"><p className="text-xs font-medium uppercase tracking-wide text-slate-400">{t("news.list.sourceSummary")}</p><p className="mt-1 line-clamp-3 text-sm leading-6 text-slate-600">{item.summary}</p></div> : null}
                    <div className="mt-3 flex flex-wrap gap-1.5" aria-label={t("news.filters.ticker")}>
                      {item.tickers.map((value) => <span key={value} className="rounded-md bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800">{value}</span>)}
                    </div>
                  </div>
                  {isSafeNewsUrl(item.url) ? <a href={item.url} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-900">{t("news.list.original")}<ArrowUpRight className="size-4" aria-hidden="true" /></a> : null}
                </div>
              </article>
            ))}
          </div>
          {visibleItems.length < filteredItems.length ? <div className="border-t border-slate-100 p-5 text-center"><button type="button" onClick={() => setVisibleCount((current) => current + PAGE_SIZE)} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-teal-700 hover:bg-teal-50">{t("news.list.loadMore")}</button></div> : null}
        </>
      )}
    </section>
  );
}

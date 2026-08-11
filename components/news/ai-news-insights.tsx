"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  LoaderCircle,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import { useTranslation } from "@/hooks/use-translation";
import type {
  Dictionary,
  TranslationKey,
  TranslationValues,
} from "@/i18n/get-dictionary";
import { requestAiNewsInsights } from "@/lib/ai-news-analysis/insights-client";
import {
  formatAiNewsDirection,
  formatAiNewsEventType,
  formatAiNewsVolatility,
} from "@/lib/ai-news-analysis/ui-formatters";
import { isSafeNewsUrl } from "@/lib/news/news-normalization";
import type {
  AiNewsDirection,
  AiNewsInsights,
  AiNewsTickerImpact,
  AiNewsTopEvent,
} from "@/types/ai-news-analysis";

type Translate = (key: TranslationKey, values?: TranslationValues) => string;
type InsightsState = {
  requestKey: string;
  data?: AiNewsInsights;
  failed: boolean;
};

const directionStyles: Record<AiNewsDirection, string> = {
  bullish: "bg-teal-50 text-teal-800 ring-teal-200",
  bearish: "bg-rose-50 text-rose-700 ring-rose-200",
  mixed: "bg-amber-50 text-amber-800 ring-amber-200",
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  unclear: "bg-slate-100 text-slate-600 ring-slate-200",
};

function DirectionBadge({
  direction,
  dictionary,
}: {
  direction: AiNewsDirection;
  dictionary: Dictionary;
}) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${directionStyles[direction]}`}
    >
      {formatAiNewsDirection(direction, dictionary)}
    </span>
  );
}

function OverviewMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-3">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums text-slate-950">{value}</dd>
    </div>
  );
}

function NewsTitleLink({ item }: { item: AiNewsTopEvent }) {
  if (!item.url || !isSafeNewsUrl(item.url)) {
    return <span className="[overflow-wrap:anywhere]">{item.title}</span>;
  }

  return (
    <a
      href={item.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-w-0 items-start gap-1.5 text-teal-800 hover:text-teal-950"
    >
      <span className="[overflow-wrap:anywhere]">{item.title}</span>
      <ArrowUpRight className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
    </a>
  );
}

function TopEventCard({
  item,
  dictionary,
  t,
  formatDate,
}: {
  item: AiNewsTopEvent;
  dictionary: Dictionary;
  t: Translate;
  formatDate: (value: string) => string;
}) {
  return (
    <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="rounded-lg bg-teal-50 px-2.5 py-1 text-sm font-semibold tabular-nums text-teal-900">
          {item.importanceScore} / 100
        </span>
        <DirectionBadge direction={item.direction} dictionary={dictionary} />
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
          {formatAiNewsVolatility(item.expectedVolatility, dictionary)}
        </span>
        <span className="rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600">
          {formatAiNewsEventType(item.eventType, dictionary)}
        </span>
        {item.needsReview ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900">
            <AlertTriangle className="size-3.5" aria-hidden="true" />
            {t("news.insights.review")}
          </span>
        ) : null}
      </div>

      <p className="mt-3 text-[15px] font-medium leading-7 text-slate-900 [overflow-wrap:anywhere]">
        {item.summary}
      </p>
      <div className="mt-3 rounded-lg bg-slate-50 px-3.5 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {t("news.insights.whatChanged")}
        </p>
        <p className="mt-1.5 text-sm leading-6 text-slate-700 [overflow-wrap:anywhere]">
          {item.whatChanged}
        </p>
      </div>

      {item.affectedTickers.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {item.affectedTickers.map((ticker) => (
            <StockTickerLink
              key={ticker}
              ticker={ticker}
              className="rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800"
            />
          ))}
        </div>
      ) : null}

      <div className="mt-4 border-t border-slate-100 pt-3">
        <h4 className="text-sm font-semibold leading-6 text-slate-900">
          <NewsTitleLink item={item} />
        </h4>
        <p className="mt-1 text-xs text-slate-500">
          {item.sourceName} · <time dateTime={item.publishedAt}>{formatDate(item.publishedAt)}</time>
        </p>
      </div>
    </article>
  );
}

function TickerImpactCard({
  impact,
  t,
  number,
}: {
  impact: AiNewsTickerImpact;
  t: Translate;
  number: Intl.NumberFormat;
}) {
  const eventLabel = t(
    impact.eventCount === 1 ? "news.insights.event" : "news.insights.events",
  );
  const directionParts = [
    impact.bullishCount > 0
      ? t("news.insights.bullishCount", { count: number.format(impact.bullishCount) })
      : null,
    impact.bearishCount > 0
      ? t("news.insights.bearishCount", { count: number.format(impact.bearishCount) })
      : null,
    impact.mixedCount > 0
      ? t("news.insights.mixedCount", { count: number.format(impact.mixedCount) })
      : null,
    impact.neutralOrUnclearCount > 0
      ? t("news.insights.neutralUnclearCount", {
          count: number.format(impact.neutralOrUnclearCount),
        })
      : null,
    impact.highVolatilityCount > 0
      ? t("news.insights.highVolatilityCount", {
          count: number.format(impact.highVolatilityCount),
        })
      : null,
  ].filter((part): part is string => Boolean(part));

  return (
    <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-base font-semibold text-slate-950">
          <StockTickerLink ticker={impact.ticker} className="font-semibold" />
        </h4>
        <span className="text-xs font-medium text-slate-500">
          {number.format(impact.eventCount)} {eventLabel}
        </span>
      </div>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        {t("news.insights.maxImportance", {
          score: number.format(impact.maxImportance),
        })}
        <span aria-hidden="true"> · </span>
        {t("news.insights.avgImportance", {
          score: number.format(impact.avgImportance),
        })}
      </p>
      {directionParts.length > 0 ? (
        <p className="mt-1 text-xs leading-5 text-slate-500">
          {directionParts.join(" · ")}
        </p>
      ) : null}
    </article>
  );
}

export function AiNewsInsights({ refreshKey }: { refreshKey: number }) {
  const { dictionary, locale, t } = useTranslation();
  const requestIdRef = useRef(0);
  const [retryNonce, setRetryNonce] = useState(0);
  const [state, setState] = useState<InsightsState>({ requestKey: "", failed: false });
  const requestKey = `${locale}:${refreshKey}:${retryNonce}`;
  const isLoading = state.requestKey !== requestKey;
  const data = state.data?.locale === locale ? state.data : undefined;

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    void requestAiNewsInsights({ locale, signal: controller.signal })
      .then((insights) => {
        if (requestId !== requestIdRef.current) return;
        setState({ requestKey, data: insights, failed: false });
      })
      .catch((error: unknown) => {
        if (requestId !== requestIdRef.current) return;
        if (error instanceof Error && error.name === "AbortError") return;
        setState({ requestKey, failed: true });
      });
    return () => {
      requestIdRef.current += 1;
      controller.abort();
    };
  }, [locale, requestKey]);

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "America/Los_Angeles",
        timeZoneName: "short",
      }),
    [locale],
  );
  const numberFormatter = useMemo(() => new Intl.NumberFormat(locale), [locale]);

  return (
    <section
      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
      aria-busy={isLoading}
      aria-labelledby="ai-news-insights-title"
    >
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="ai-news-insights-title" className="text-lg font-semibold text-slate-950">
              {t("news.insights.title")}
            </h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
              {t("news.insights.description")}
            </p>
          </div>
        </div>
        {data ? (
          <span className="self-start whitespace-nowrap rounded-full bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600">
            {t("news.insights.pacificDate", { date: data.pacificDate })}
          </span>
        ) : null}
      </div>

      {isLoading ? (
        <div className="flex min-h-32 items-center justify-center text-sm text-slate-500">
          <LoaderCircle className="mr-2 size-5 animate-spin text-teal-700" aria-hidden="true" />
          {t("news.insights.loading")}
        </div>
      ) : state.failed ? (
        <div className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-4" role="alert">
          <p className="text-sm text-rose-700">{t("news.insights.loadFailed")}</p>
          <button
            type="button"
            onClick={() => setRetryNonce((current) => current + 1)}
            className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            {t("common.retry")}
          </button>
        </div>
      ) : !data || data.overview.analyzedCount === 0 ? (
        <p className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm leading-6 text-slate-600">
          {t("news.insights.empty")}
        </p>
      ) : (
        <div className="mt-6 space-y-7">
          <div className="grid min-w-0 grid-cols-2 gap-3 lg:grid-cols-5">
            <OverviewMetric label={t("news.insights.analyzed")} value={data.overview.analyzedCount} />
            <OverviewMetric label={t("news.insights.highImportance")} value={data.overview.highImportanceCount} />
            <OverviewMetric label={t("news.insights.highVolatility")} value={data.overview.highVolatilityCount} />
            <OverviewMetric label={t("news.insights.review")} value={data.overview.reviewCount} />
            <div className="col-span-2 min-w-0 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-3 lg:col-span-1">
              <p className="text-xs font-medium text-slate-500">{t("news.insights.direction")}</p>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-700">
                <span>{formatAiNewsDirection("bullish", dictionary)} {data.overview.directions.bullish}</span>
                <span>{formatAiNewsDirection("bearish", dictionary)} {data.overview.directions.bearish}</span>
                <span>{formatAiNewsDirection("mixed", dictionary)} {data.overview.directions.mixed}</span>
                <span>{t("news.insights.neutralUnclear")} {data.overview.directions.neutralOrUnclear}</span>
              </div>
            </div>
          </div>

          <section aria-labelledby="ai-news-top-events-title">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <h3 id="ai-news-top-events-title" className="text-base font-semibold text-slate-950">
                {t("news.insights.topEvents")}
              </h3>
              <p className="text-xs leading-5 text-slate-500">{t("news.insights.researchOnly")}</p>
            </div>
            {data.topEvents.length > 0 ? (
              <div className="mt-3 grid min-w-0 gap-3 xl:grid-cols-2">
                {data.topEvents.map((item) => (
                  <TopEventCard
                    key={item.analysisId}
                    item={item}
                    dictionary={dictionary}
                    t={t}
                    formatDate={(value) => dateFormatter.format(new Date(value))}
                  />
                ))}
              </div>
            ) : (
              <p className="mt-3 rounded-xl bg-slate-50 px-4 py-5 text-sm leading-6 text-slate-600">
                {t("news.insights.topEventsEmpty")}
              </p>
            )}
          </section>

          <div className="grid min-w-0 gap-6 xl:grid-cols-2">
            <section className="min-w-0" aria-labelledby="ai-news-actionable-title">
              <h3 id="ai-news-actionable-title" className="text-base font-semibold text-slate-950">
                {t("news.insights.actionable")}
              </h3>
              {data.actionableResearch.length > 0 ? (
                <ol className="mt-3 space-y-2">
                  {data.actionableResearch.map((item) => (
                    <li key={item.analysisId} className="min-w-0 rounded-xl border border-slate-200 px-4 py-3">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold tabular-nums text-teal-800">{item.importanceScore} / 100</span>
                        <DirectionBadge direction={item.direction} dictionary={dictionary} />
                        <span className="text-xs text-slate-500">{formatAiNewsEventType(item.eventType, dictionary)}</span>
                      </div>
                      <p className="mt-2 text-sm font-medium leading-6 text-slate-900"><NewsTitleLink item={item} /></p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 rounded-xl bg-slate-50 px-4 py-5 text-sm leading-6 text-slate-600">
                  {t("news.insights.actionableEmpty")}
                </p>
              )}
            </section>

            <section className="min-w-0" aria-labelledby="ai-news-ticker-impact-title">
              <h3 id="ai-news-ticker-impact-title" className="text-base font-semibold text-slate-950">
                {t("news.insights.tickerImpact")}
              </h3>
              {data.tickerImpact.length > 0 ? (
                <div className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2">
                  {data.tickerImpact.map((impact) => (
                    <TickerImpactCard key={impact.ticker} impact={impact} t={t} number={numberFormatter} />
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-slate-50 px-4 py-5 text-sm leading-6 text-slate-600">
                  {dictionary["news.ai.noGroundedTickers"]}
                </p>
              )}
            </section>
          </div>

          <section className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3.5">
            <h3 className="text-sm font-semibold text-slate-900">{t("news.insights.lowSignal")}</h3>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              {t("news.insights.lowSignalSummary", {
                low: numberFormatter.format(data.lowSignalCount),
                total: numberFormatter.format(data.overview.analyzedCount),
              })}
            </p>
          </section>
        </div>
      )}
    </section>
  );
}

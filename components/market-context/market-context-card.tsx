"use client";

import { useMemo } from "react";
import { ArrowDown, ArrowUp, ChartLine, ChevronDown, ChevronUp, CircleMinus, Clock3 } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import {
  formatMarketContextChange,
  formatMarketContextPercent,
  formatMarketContextValue,
} from "@/lib/market-context/format";
import { isLiveQuoteStale } from "@/lib/live-quotes/freshness";
import type { MarketContextQuote } from "@/types/market-context";

export function MarketContextCard({
  quote,
  now,
  isChartExpanded,
  onToggleChart,
}: {
  quote: MarketContextQuote;
  now: number;
  isChartExpanded: boolean;
  onToggleChart: () => void;
}) {
  const { locale, t } = useTranslation();
  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }),
    [locale],
  );
  const isStale = quote.status === "available" && isLiveQuoteStale(
    quote.providerTimestamp,
    new Date(now),
  );

  if (quote.status !== "available" || quote.current === null) {
    return (
      <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
        <CardHeading quote={quote} />
        <div className="mt-5 rounded-lg bg-slate-50 px-3 py-4">
          <p className="flex items-center gap-2 text-sm font-medium text-slate-700"><CircleMinus className="size-4 text-slate-400" aria-hidden="true" />{t("marketContext.unavailable")}</p>
          <p className="mt-2 text-xs leading-5 text-slate-500">{t("marketContext.unavailableHelp")}</p>
        </div>
        <ChartToggle quote={quote} expanded={isChartExpanded} onClick={onToggleChart} />
      </article>
    );
  }

  const direction = quote.changePercent === null ? "neutral" : quote.changePercent > 0 ? "positive" : quote.changePercent < 0 ? "negative" : "neutral";
  const DirectionIcon = direction === "positive" ? ArrowUp : direction === "negative" ? ArrowDown : CircleMinus;
  const directionClass = direction === "positive" ? "bg-sky-50 text-sky-700" : direction === "negative" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600";

  return (
    <article className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
      <CardHeading quote={quote} isStale={isStale} />
      <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-medium text-slate-500">{t("marketContext.current")}</p><p className="mt-1 text-2xl font-semibold tabular-nums text-slate-950">{formatMarketContextValue(quote.current, quote.assetType, locale)}</p></div>
        {quote.change !== null && quote.changePercent !== null ? <div aria-label={`${t("marketContext.change")}: ${formatMarketContextChange(quote.change, locale)}, ${formatMarketContextPercent(quote.changePercent, locale)}`} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold tabular-nums ${directionClass}`}><DirectionIcon className="size-3.5" aria-hidden="true" /><span aria-hidden="true">{formatMarketContextChange(quote.change, locale)} · {formatMarketContextPercent(quote.changePercent, locale)}</span></div> : null}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-slate-100 pt-4 text-sm">
        <Value label={t("marketContext.open")} value={formatNullable(quote.open, quote, locale)} />
        <Value label={t("marketContext.previousClose")} value={formatNullable(quote.previousClose, quote, locale)} />
        <Value label={t("marketContext.high")} value={formatNullable(quote.high, quote, locale)} />
        <Value label={t("marketContext.low")} value={formatNullable(quote.low, quote, locale)} />
      </dl>
      {quote.providerTimestamp ? <p className="mt-4 flex items-start gap-1.5 text-[11px] leading-4 text-slate-400"><Clock3 className="mt-0.5 size-3 shrink-0" aria-hidden="true" /><span>{t("liveQuotes.lastMarketUpdate")}: <time dateTime={quote.providerTimestamp}>{dateFormatter.format(new Date(quote.providerTimestamp))}</time></span></p> : null}
      <ChartToggle quote={quote} expanded={isChartExpanded} onClick={onToggleChart} />
    </article>
  );
}

function ChartToggle({
  quote,
  expanded,
  onClick,
}: {
  quote: MarketContextQuote;
  expanded: boolean;
  onClick: () => void;
}) {
  const { t } = useTranslation();
  const ToggleIcon = expanded ? ChevronUp : ChevronDown;
  return (
    <div className="mt-4 border-t border-slate-100 pt-3">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={`market-context-chart-${quote.assetId}`}
        onClick={onClick}
        className="inline-flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm font-medium text-teal-700 hover:bg-teal-50"
      >
        <span className="inline-flex items-center gap-2">
          <ChartLine className="size-4" aria-hidden="true" />
          {t(expanded ? "marketContext.chart.hide" : "marketContext.chart.show")}
        </span>
        <ToggleIcon className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function CardHeading({ quote, isStale = false }: { quote: MarketContextQuote; isStale?: boolean }) {
  const { t } = useTranslation();
  return <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h4 className="text-base font-semibold text-slate-950">{quote.displaySymbol}</h4><span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-500">{t(`marketContext.assetType.${quote.assetType}`)}</span>{isStale ? <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">{t("liveQuotes.stale")}</span> : null}</div><p className="mt-1 break-words text-xs leading-5 text-slate-500">{quote.displayName}</p></div>;
}

function Value({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-1 break-words font-medium tabular-nums text-slate-800">{value}</dd></div>;
}

function formatNullable(value: number | null, quote: MarketContextQuote, locale: "en-US" | "zh-CN"): string {
  return value === null ? "—" : formatMarketContextValue(value, quote.assetType, locale);
}

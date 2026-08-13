"use client";

import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUp, CircleMinus, RefreshCw } from "lucide-react";
import { useMarketContextSnapshot } from "@/hooks/use-market-context-snapshot";
import type { MarketContextSnapshotController } from "@/hooks/use-market-context-snapshot";
import { useTranslation } from "@/hooks/use-translation";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import {
  formatMarketContextPercent,
  formatMarketContextValue,
} from "@/lib/market-context/format";
import {
  MARKET_CONTEXT_GROUPS,
  MARKET_CONTEXT_UNIVERSE,
} from "@/lib/market-context/constants";
import type {
  MarketContextAssetDefinition,
  MarketContextQuote,
} from "@/types/market-context";

const definitionsById = new Map(
  MARKET_CONTEXT_UNIVERSE.map((asset) => [asset.id, asset]),
);

export function TodayMarketSnapshot() {
  const controller = useMarketContextSnapshot();
  return <TodayMarketSnapshotView controller={controller} />;
}

export function TodayMarketSnapshotView({
  controller,
}: {
  controller: MarketContextSnapshotController;
}) {
  const { locale, t } = useTranslation();
  const {
    snapshot,
    isLoading,
    errorCode,
    refreshFailed,
    now,
    refresh,
  } = controller;
  const quotesById = new Map(
    snapshot?.assets.map((quote) => [quote.assetId, quote]) ?? [],
  );

  return (
    <section
      aria-labelledby="today-market-heading"
      aria-busy={isLoading && !snapshot}
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 id="today-market-heading" className="text-base font-semibold tracking-[-0.01em] text-slate-950 sm:text-lg">
            {t("today.market.title")}
          </h2>
          {snapshot ? (
            <p className="mt-1 text-xs text-slate-500">
              {t("liveQuotes.autoRefresh")} · {formatUpdatedAgo(snapshot.asOf, now, t)}
            </p>
          ) : null}
        </div>
        <Link
          href="/premarket-plan#market-context"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-teal-700 transition-colors hover:bg-teal-50 hover:text-teal-900"
        >
          {t("today.market.viewFull")}
          <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
        </Link>
      </div>

      {refreshFailed && snapshot ? (
        <p role="status" className="border-b border-amber-100 bg-amber-50 px-5 py-2.5 text-xs font-medium text-amber-800 sm:px-6">
          {t("liveQuotes.refreshFailed")}
        </p>
      ) : null}

      {errorCode && !snapshot ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-b border-rose-100 bg-rose-50 px-5 py-3 text-sm text-rose-800 sm:px-6">
          <p>{t(errorCode === "UNAUTHORIZED" ? "marketContext.error.unauthorized" : ERROR_TRANSLATION_KEYS[errorCode])}</p>
          <button
            type="button"
            onClick={() => void refresh(false)}
            disabled={isLoading}
            className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 text-sm font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-60"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            {t("common.retry")}
          </button>
        </div>
      ) : null}

      <div className="grid min-w-0 gap-5 p-5 sm:p-6 xl:grid-cols-[4fr_3fr]">
        {MARKET_CONTEXT_GROUPS.map((group) => {
          const definitions = group.assetIds.flatMap((assetId) => {
            const definition = definitionsById.get(assetId);
            return definition ? [definition] : [];
          });
          return (
            <section key={group.id} aria-labelledby={`today-market-${group.id}`} className="min-w-0">
              <h3 id={`today-market-${group.id}`} className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                {t(group.labelKey)}
              </h3>
              <div className={`mt-2.5 grid grid-cols-2 gap-2.5 ${group.id === "market" ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
                {definitions.map((definition) => (
                  isLoading && !snapshot && !errorCode ? (
                    <MarketAssetSkeleton key={definition.id} />
                  ) : (
                    <MarketAsset
                      key={definition.id}
                      definition={definition}
                      quote={quotesById.get(definition.id)}
                      locale={locale}
                    />
                  )
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}

function MarketAsset({
  definition,
  quote,
  locale,
}: {
  definition: MarketContextAssetDefinition;
  quote: MarketContextQuote | undefined;
  locale: "en-US" | "zh-CN";
}) {
  const { t } = useTranslation();

  if (!quote || quote.status !== "available" || quote.current === null) {
    return (
      <article className="min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
        <h4 className="text-sm font-semibold text-slate-900">{definition.displaySymbol}</h4>
        <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <CircleMinus aria-hidden="true" className="size-3.5" />
          {t("marketContext.unavailable")}
        </p>
      </article>
    );
  }

  const direction = quote.changePercent === null
    ? "neutral"
    : quote.changePercent > 0
      ? "positive"
      : quote.changePercent < 0
        ? "negative"
        : "neutral";
  const DirectionIcon = direction === "positive"
    ? ArrowUp
    : direction === "negative"
      ? ArrowDown
      : CircleMinus;
  const directionClass = direction === "positive"
    ? "text-sky-700"
    : direction === "negative"
      ? "text-amber-800"
      : "text-slate-500";

  return (
    <article className="min-w-0 rounded-xl border border-slate-200 bg-white px-3.5 py-3">
      <h4 className="text-sm font-semibold text-slate-900">{quote.displaySymbol}</h4>
      <p className="mt-2 truncate text-base font-semibold tabular-nums text-slate-950 sm:text-lg">
        {formatMarketContextValue(quote.current, quote.assetType, locale)}
      </p>
      {quote.changePercent !== null ? (
        <p
          aria-label={`${t("marketContext.change")}: ${formatMarketContextPercent(quote.changePercent, locale)}`}
          className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${directionClass}`}
        >
          <DirectionIcon aria-hidden="true" className="size-3.5" />
          {formatMarketContextPercent(quote.changePercent, locale)}
        </p>
      ) : (
        <p className="mt-1 text-xs text-slate-400">—</p>
      )}
    </article>
  );
}

function MarketAssetSkeleton() {
  return (
    <div aria-hidden="true" className="h-[92px] animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
  );
}

function formatUpdatedAgo(
  timestamp: string,
  now: number,
  t: ReturnType<typeof useTranslation>["t"],
): string {
  const seconds = Math.max(0, Math.floor((now - Date.parse(timestamp)) / 1_000));
  return seconds < 5
    ? t("liveQuotes.updatedJustNow")
    : t("liveQuotes.updatedSecondsAgo", { seconds });
}

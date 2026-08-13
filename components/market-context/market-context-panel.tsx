"use client";

import { useMemo, useState } from "react";
import { Gauge, LoaderCircle, RefreshCw } from "lucide-react";
import { MarketContextCard } from "@/components/market-context/market-context-card";
import { MarketContextChartPanel } from "@/components/market-context/market-context-chart-panel";
import { useMarketContextSnapshot } from "@/hooks/use-market-context-snapshot";
import { useTranslation } from "@/hooks/use-translation";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import { MARKET_CONTEXT_GROUPS, MARKET_CONTEXT_UNIVERSE } from "@/lib/market-context/constants";
import type { MarketContextAssetDefinition } from "@/types/market-context";

const assetDefinitionsById = new Map<string, MarketContextAssetDefinition>(
  MARKET_CONTEXT_UNIVERSE.map((asset) => [asset.id, asset]),
);

export function MarketContextPanel() {
  const { locale, t } = useTranslation();
  const [expandedAssetId, setExpandedAssetId] = useState<string>();
  const {
    snapshot,
    isLoading,
    errorCode,
    refreshFailed,
    now,
    refresh,
  } = useMarketContextSnapshot();

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }),
    [locale],
  );
  const assetsById = new Map(snapshot?.assets.map((asset) => [asset.assetId, asset]) ?? []);

  return (
    <section id="market-context" aria-labelledby="market-context-title" aria-busy={isLoading} className="scroll-mt-5 rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Gauge className="size-5" aria-hidden="true" /></span>
          <div><h2 id="market-context-title" className="text-lg font-semibold text-slate-950">{t("marketContext.title")}</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{t("marketContext.description")}</p>{snapshot ? <p className="mt-1.5 text-xs text-slate-500">{t("liveQuotes.autoRefresh")} · {formatUpdatedAgo(snapshot.asOf, now, t)}</p> : null}</div>
        </div>
        <button type="button" onClick={() => void refresh(true)} disabled={isLoading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-teal-700 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-60">
          {isLoading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}{t(isLoading ? "marketContext.refreshing" : "marketContext.refresh")}
        </button>
      </div>

      {snapshot && refreshFailed ? <p role="status" className="mt-3 text-xs font-medium text-amber-700">{t("liveQuotes.refreshFailed")}</p> : null}

      {errorCode ? <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><p>{t(errorCode === "UNAUTHORIZED" ? "marketContext.error.unauthorized" : ERROR_TRANSLATION_KEYS[errorCode])}</p><button type="button" onClick={() => void refresh(Boolean(snapshot))} disabled={isLoading} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-medium text-rose-800 hover:bg-rose-100 disabled:opacity-60"><RefreshCw className="size-4" aria-hidden="true" />{t("common.retry")}</button></div> : null}

      {!snapshot && isLoading ? <LoadingGrid label={t("marketContext.loading")} /> : snapshot ? (
        <div className="mt-6 space-y-6">
          {MARKET_CONTEXT_GROUPS.map((group) => {
            const assets = group.assetIds.flatMap((assetId) => {
              const asset = assetsById.get(assetId);
              return asset ? [asset] : [];
            });
            if (!assets.length) return null;
            const headingId = `market-context-${group.id}-heading`;
            const columns = group.id === "market" ? "xl:grid-cols-4" : "xl:grid-cols-3";
            const expandedAsset = expandedAssetId && group.assetIds.some((assetId) => assetId === expandedAssetId)
              ? assetDefinitionsById.get(expandedAssetId)
              : undefined;
            return <section key={group.id} aria-labelledby={headingId}><h3 id={headingId} className="text-sm font-semibold uppercase tracking-[0.1em] text-slate-500">{t(group.labelKey)}</h3><div className={`mt-3 grid gap-3 md:grid-cols-2 ${columns}`}>{assets.map((quote) => <MarketContextCard key={quote.assetId} quote={quote} now={now} isChartExpanded={expandedAssetId === quote.assetId} onToggleChart={() => setExpandedAssetId((current) => current === quote.assetId ? undefined : quote.assetId)} />)}</div>{expandedAsset ? <MarketContextChartPanel key={expandedAsset.id} asset={expandedAsset} /> : null}</section>;
          })}
          <p className="text-xs text-slate-400">{t("marketContext.asOf")}: <time dateTime={snapshot.asOf}>{dateFormatter.format(new Date(snapshot.asOf))}</time></p>
        </div>
      ) : null}
    </section>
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

function LoadingGrid({ label }: { label: string }) {
  return <div className="mt-6"><p className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin text-teal-700" aria-hidden="true" />{label}</p><div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white" />)}</div></div>;
}

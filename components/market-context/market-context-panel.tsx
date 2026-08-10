"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Gauge, LoaderCircle, RefreshCw } from "lucide-react";
import { MarketContextCard } from "@/components/market-context/market-context-card";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";
import { ERROR_TRANSLATION_KEYS, type AppErrorCode } from "@/lib/app-errors";
import { MarketContextClientError, requestMarketContext } from "@/lib/market-context/client";
import type { MarketContextQuote, MarketContextSnapshot } from "@/types/market-context";

const groups = [
  { key: "marketContext.group.market", roles: new Set<MarketContextQuote["role"]>(["broad_market"]) },
  { key: "marketContext.group.growthTech", roles: new Set<MarketContextQuote["role"]>(["growth_tech"]) },
  { key: "marketContext.group.risk", roles: new Set<MarketContextQuote["role"]>(["volatility"]) },
  { key: "marketContext.group.breadth", roles: new Set<MarketContextQuote["role"]>(["small_caps", "semiconductors"]) },
] as const satisfies ReadonlyArray<{ key: TranslationKey; roles: ReadonlySet<MarketContextQuote["role"]> }>;

export function MarketContextPanel() {
  const { locale, t } = useTranslation();
  const [snapshot, setSnapshot] = useState<MarketContextSnapshot>();
  const [isLoading, setIsLoading] = useState(true);
  const [errorCode, setErrorCode] = useState<AppErrorCode>();
  const controllerRef = useRef<AbortController | undefined>(undefined);
  const requestIdRef = useRef(0);

  const load = useCallback(async (refresh: boolean) => {
    const requestId = ++requestIdRef.current;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsLoading(true);
    setErrorCode(undefined);
    try {
      const nextSnapshot = await requestMarketContext({ refresh, signal: controller.signal });
      if (requestId === requestIdRef.current) setSnapshot(nextSnapshot);
    } catch (error) {
      if (requestId !== requestIdRef.current || (error instanceof Error && error.name === "AbortError")) return;
      setErrorCode(error instanceof MarketContextClientError ? error.code : "MARKET_CONTEXT_FAILED");
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
        controllerRef.current = undefined;
      }
    }
  }, []);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    controllerRef.current = controller;
    void requestMarketContext({ refresh: false, signal: controller.signal })
      .then((nextSnapshot) => {
        if (requestId === requestIdRef.current) setSnapshot(nextSnapshot);
      })
      .catch((error: unknown) => {
        if (requestId !== requestIdRef.current || (error instanceof Error && error.name === "AbortError")) return;
        setErrorCode(error instanceof MarketContextClientError ? error.code : "MARKET_CONTEXT_FAILED");
      })
      .finally(() => {
        if (requestId === requestIdRef.current) {
          setIsLoading(false);
          controllerRef.current = undefined;
        }
      });
    return () => {
      requestIdRef.current += 1;
      controllerRef.current?.abort();
    };
  }, []);

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }),
    [locale],
  );

  return (
    <section aria-labelledby="market-context-title" aria-busy={isLoading} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><Gauge className="size-5" aria-hidden="true" /></span>
          <div><h2 id="market-context-title" className="text-lg font-semibold text-slate-950">{t("marketContext.title")}</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{t("marketContext.description")}</p></div>
        </div>
        <button type="button" onClick={() => void load(true)} disabled={isLoading} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-teal-700 hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-60">
          {isLoading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}{t(isLoading ? "marketContext.refreshing" : "marketContext.refresh")}
        </button>
      </div>

      {errorCode ? <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><p>{t(errorCode === "UNAUTHORIZED" ? "marketContext.error.unauthorized" : ERROR_TRANSLATION_KEYS[errorCode])}</p><button type="button" onClick={() => void load(Boolean(snapshot))} disabled={isLoading} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-medium text-rose-800 hover:bg-rose-100 disabled:opacity-60"><RefreshCw className="size-4" aria-hidden="true" />{t("common.retry")}</button></div> : null}

      {!snapshot && isLoading ? <LoadingGrid label={t("marketContext.loading")} /> : snapshot ? (
        <div className="mt-6 space-y-6">
          {groups.map((group) => {
            const assets = snapshot.assets.filter((asset) => group.roles.has(asset.role));
            if (!assets.length) return null;
            return <section key={group.key} aria-labelledby={`${group.key}-heading`.replaceAll(".", "-")}><h3 id={`${group.key}-heading`.replaceAll(".", "-")} className="text-sm font-semibold uppercase tracking-[0.1em] text-slate-500">{t(group.key)}</h3><div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{assets.map((quote) => <MarketContextCard key={quote.assetId} quote={quote} />)}</div></section>;
          })}
          <p className="text-xs text-slate-400">{t("marketContext.asOf")}: <time dateTime={snapshot.asOf}>{dateFormatter.format(new Date(snapshot.asOf))}</time></p>
        </div>
      ) : null}
    </section>
  );
}

function LoadingGrid({ label }: { label: string }) {
  return <div className="mt-6"><p className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin text-teal-700" aria-hidden="true" />{label}</p><div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white" />)}</div></div>;
}

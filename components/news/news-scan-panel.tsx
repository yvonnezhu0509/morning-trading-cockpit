"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { LoaderCircle, RefreshCw, ScanSearch } from "lucide-react";
import { AiNewsInsights } from "@/components/news/ai-news-insights";
import { RecentNewsList } from "@/components/news/recent-news-list";
import { useTranslation } from "@/hooks/use-translation";
import { ERROR_TRANSLATION_KEYS, isAppErrorCode, type AppErrorCode } from "@/lib/app-errors";
import {
  getLatestNewsScanRun,
  NewsClientError,
} from "@/lib/news/news-supabase-client";
import type { NewsScanResponse, NewsScanRun } from "@/types/news";

function parseScanResponse(value: unknown): NewsScanResponse | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  if (
    typeof data.ok !== "boolean" ||
    typeof data.scanRunId !== "string" ||
    (data.status !== "succeeded" && data.status !== "partial" && data.status !== "failed") ||
    typeof data.requestedTickerCount !== "number" ||
    typeof data.successfulTickerCount !== "number" ||
    typeof data.failedTickerCount !== "number" ||
    typeof data.fetchedCount !== "number" ||
    typeof data.insertedCount !== "number" ||
    typeof data.duplicateCount !== "number" ||
    typeof data.completedAt !== "string"
  ) return null;
  return data as unknown as NewsScanResponse;
}

async function fetchNewsDashboard() {
  return getLatestNewsScanRun();
}

function newsLoadErrorCode(error: unknown): AppErrorCode {
  return error instanceof NewsClientError ? error.code : "NEWS_LOAD_FAILED";
}

export function NewsScanPanel() {
  const { locale, t } = useTranslation();
  const [latestRun, setLatestRun] = useState<NewsScanRun | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<AppErrorCode>();
  const [isScanning, setIsScanning] = useState(false);
  const [scanError, setScanError] = useState<AppErrorCode>();
  const [scanResult, setScanResult] = useState<NewsScanResponse>();
  const [newsRefreshKey, setNewsRefreshKey] = useState(0);
  const [insightsRefreshKey, setInsightsRefreshKey] = useState(0);

  const refreshInsights = useCallback(() => {
    setInsightsRefreshKey((current) => current + 1);
  }, []);

  const retrieveDashboard = useCallback(async () => {
    try {
      const nextRun = await fetchNewsDashboard();
      setLatestRun(nextRun);
      setLoadError(undefined);
    } catch (error) {
      setLoadError(newsLoadErrorCode(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchNewsDashboard()
      .then((nextRun) => {
        if (!active) return;
        setLatestRun(nextRun);
        setLoadError(undefined);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(newsLoadErrorCode(error));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  function retryLoad() {
    setIsLoading(true);
    setLoadError(undefined);
    void retrieveDashboard();
  }

  async function scanNews() {
    if (isScanning) return;
    setIsScanning(true);
    setScanError(undefined);
    setScanResult(undefined);
    try {
      const response = await fetch("/api/news/scan", { method: "POST" });
      const payload: unknown = await response.json().catch(() => null);
      const result = parseScanResponse(payload);
      if (!response.ok || !result) {
        const code = payload && typeof payload === "object" ? (payload as Record<string, unknown>).code : null;
        setScanError(isAppErrorCode(code) ? code : "NEWS_SCAN_FAILED");
        if (result) await retrieveDashboard();
        return;
      }
      setScanResult(result);
      setNewsRefreshKey((current) => current + 1);
      await retrieveDashboard();
    } catch {
      setScanError("NETWORK_ERROR");
    } finally {
      setIsScanning(false);
    }
  }

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }),
    [locale],
  );

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700"><ScanSearch className="size-5" aria-hidden="true" /></span>
            <div><h2 className="text-lg font-semibold text-slate-950">{t("news.scan.title")}</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{t("news.scan.description")}</p></div>
          </div>
          <button type="button" onClick={() => void scanNews()} disabled={isScanning} className="inline-flex max-w-full shrink-0 items-center justify-center gap-2 whitespace-normal rounded-lg bg-teal-700 px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60">
            {isScanning ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <ScanSearch className="size-4" aria-hidden="true" />}
            {t(isScanning ? "news.scan.scanning" : "news.scan.button")}
          </button>
        </div>
        {scanResult ? <p role="status" className="mt-4 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-800">{t(scanResult.status === "partial" ? "news.scan.notice.partial" : "news.scan.notice.succeeded", { inserted: scanResult.insertedCount, duplicates: scanResult.duplicateCount, successful: scanResult.successfulTickerCount, requested: scanResult.requestedTickerCount })}</p> : null}
        {scanError ? <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{t(ERROR_TRANSLATION_KEYS[scanError])}</p> : null}

        <div className="mt-6 border-t border-slate-100 pt-5">
          <h3 className="text-sm font-semibold text-slate-900">{t("news.scan.latestTitle")}</h3>
          {isLoading ? <p className="mt-3 flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="size-4 animate-spin text-teal-700" aria-hidden="true" />{t("news.scan.loading")}</p> : loadError ? <div className="mt-3"><p className="text-sm text-rose-700">{t(ERROR_TRANSLATION_KEYS[loadError])}</p><button type="button" onClick={retryLoad} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-teal-700 hover:bg-teal-50"><RefreshCw className="size-4" aria-hidden="true" />{t("news.scan.retry")}</button></div> : latestRun ? (
            <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
              <Metric label={t("news.scan.provider")} value="Finnhub" />
              <Metric label={t("news.scan.status")} value={t(`news.scan.status.${latestRun.status}`)} />
              <Metric label={t("news.scan.started")} value={dateFormatter.format(new Date(latestRun.startedAt))} />
              <Metric label={t("news.scan.completed")} value={latestRun.completedAt ? dateFormatter.format(new Date(latestRun.completedAt)) : t("common.noValue")} />
              <Metric label={t("news.scan.requested")} value={String(latestRun.requestedTickers.length)} />
              <Metric label={t("news.scan.fetched")} value={String(latestRun.fetchedCount)} />
              <Metric label={t("news.scan.newItems")} value={String(latestRun.insertedCount)} />
              <Metric label={t("news.scan.duplicates")} value={String(latestRun.duplicateCount)} />
            </dl>
          ) : <p className="mt-3 text-sm text-slate-500">{t("news.scan.noRuns")}</p>}
        </div>
      </section>
      <AiNewsInsights refreshKey={insightsRefreshKey} />
      <RecentNewsList
        refreshKey={newsRefreshKey}
        onAnalysisSaved={refreshInsights}
      />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-xl bg-slate-50 p-3"><dt className="text-xs font-medium text-slate-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-900">{value}</dd></div>;
}

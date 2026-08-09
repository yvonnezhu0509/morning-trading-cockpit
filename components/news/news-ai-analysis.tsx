"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, ChevronUp, LoaderCircle, RefreshCw, Sparkles } from "lucide-react";
import { NewsAiAnalysisResult } from "@/components/news/news-ai-analysis-result";
import { useTranslation } from "@/hooks/use-translation";
import {
  applyNewsAiBatchResult,
  type NewsAiBatchCardUpdate,
} from "@/lib/ai-news-analysis/batch-ui";
import {
  NewsAiAnalysisClientError,
  requestNewsAiAnalysis,
  type NewsAiAnalysisResponse,
} from "@/lib/ai-news-analysis/client";
import { ERROR_TRANSLATION_KEYS, type AppErrorCode } from "@/lib/app-errors";

type FailedAction = { code: AppErrorCode; force: boolean };
type ActiveAction = "analyze" | "reanalyze";

type Props = {
  newsItemId: string;
  batchBusy: boolean;
  batchUpdate?: NewsAiBatchCardUpdate;
  onItemBusyChange: (newsItemId: string, isBusy: boolean) => void;
  onAnalysisSaved: () => void;
};

export function NewsAiAnalysis({
  newsItemId,
  batchBusy,
  batchUpdate,
  onItemBusyChange,
  onAnalysisSaved,
}: Props) {
  const { locale, t } = useTranslation();
  const analysisRegionId = useId();
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const [result, setResult] = useState<NewsAiAnalysisResponse>();
  const [activeAction, setActiveAction] = useState<ActiveAction>();
  const [failedAction, setFailedAction] = useState<FailedAction>();
  const [isExpanded, setIsExpanded] = useState(false);
  const [appliedBatchRevision, setAppliedBatchRevision] = useState<number>();

  if (batchUpdate && batchUpdate.revision !== appliedBatchRevision) {
    setAppliedBatchRevision(batchUpdate.revision);
    setResult((current) => applyNewsAiBatchResult(current, batchUpdate.result));
    if (batchUpdate.result.status === "failed") {
      setFailedAction({ code: batchUpdate.result.errorCode, force: false });
    } else {
      setFailedAction(undefined);
      setIsExpanded(true);
    }
  }

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      if (inFlightRef.current) {
        onItemBusyChange(newsItemId, false);
      }
      inFlightRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, [newsItemId, onItemBusyChange]);

  async function runAnalysis(force: boolean) {
    if (batchBusy || inFlightRef.current) return;
    inFlightRef.current = true;
    onItemBusyChange(newsItemId, true);
    const requestId = ++requestIdRef.current;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    setActiveAction(force ? "reanalyze" : "analyze");
    setFailedAction(undefined);

    try {
      const nextResult = await requestNewsAiAnalysis({
        newsItemId,
        analysisLocale: locale,
        force,
        signal: controller.signal,
      });
      if (requestId !== requestIdRef.current) return;
      setResult(nextResult);
      setIsExpanded(true);
      onAnalysisSaved();
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      if (error instanceof Error && error.name === "AbortError") return;
      setFailedAction({
        code: error instanceof NewsAiAnalysisClientError ? error.code : "AI_ANALYSIS_FAILED",
        force,
      });
    } finally {
      if (requestId === requestIdRef.current) {
        inFlightRef.current = false;
        abortControllerRef.current = null;
        setActiveAction(undefined);
        onItemBusyChange(newsItemId, false);
      }
    }
  }

  function reanalyze() {
    if (
      batchBusy ||
      inFlightRef.current ||
      !window.confirm(t("news.ai.reanalyzeConfirm"))
    ) return;
    void runAnalysis(true);
  }

  const isLoading = activeAction !== undefined;
  const analysisActionDisabled = isLoading || batchBusy;

  return (
    <div
      className="mt-4 min-w-0 border-t border-slate-100 pt-4"
      aria-busy={isLoading || batchBusy}
    >
      {result ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-controls={analysisRegionId}
            onClick={() => setIsExpanded((current) => !current)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-teal-800 hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
          >
            {isExpanded ? <ChevronUp className="size-4" aria-hidden="true" /> : <ChevronDown className="size-4" aria-hidden="true" />}
            {t(isExpanded ? "news.ai.hide" : "news.ai.show")}
          </button>
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={reanalyze}
              disabled={analysisActionDisabled}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {activeAction === "reanalyze" ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}
              {activeAction === "reanalyze" ? t("news.ai.analyzing") : t("news.ai.reanalyze")}
            </button>
            <span className="text-xs text-slate-500">{t("news.ai.reanalyzeUsage")}</span>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void runAnalysis(false)}
          disabled={analysisActionDisabled}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-65"
        >
          {isLoading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
          {isLoading ? t("news.ai.analyzing") : t("news.ai.analyze")}
        </button>
      )}

      {failedAction ? (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-rose-50 px-3 py-2" role="alert">
          <p className="min-w-0 text-sm text-rose-700">{t(ERROR_TRANSLATION_KEYS[failedAction.code])}</p>
          <button
            type="button"
            disabled={analysisActionDisabled}
            onClick={() => void runAnalysis(failedAction.force)}
            className="text-sm font-semibold text-teal-800 hover:text-teal-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-60"
          >
            {t("common.retry")}
          </button>
        </div>
      ) : null}

      {result ? (
        <div id={analysisRegionId} hidden={!isExpanded}>
          <NewsAiAnalysisResult analysis={result.analysis} cached={result.cached} />
        </div>
      ) : null}
    </div>
  );
}

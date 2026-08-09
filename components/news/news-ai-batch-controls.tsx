"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LoaderCircle, Sparkles } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import {
  requestNewsAiBatchAnalysis,
  type NewsAiBatchClientResult,
} from "@/lib/ai-news-analysis/batch-client";
import {
  canAnalyzeNewsPage,
  formatNewsAiBatchSummary,
  formatNewsAiBatchTokens,
  isCurrentNewsAiBatchResponse,
} from "@/lib/ai-news-analysis/batch-ui";
import { MAX_AI_NEWS_BATCH_SIZE } from "@/lib/ai-news-analysis/constants";
import { NewsAiAnalysisClientError } from "@/lib/ai-news-analysis/client";
import { ERROR_TRANSLATION_KEYS, type AppErrorCode } from "@/lib/app-errors";
import type { AiNewsAnalysisBatchSummary } from "@/types/ai-news-analysis";

type Props = {
  pageIdentity: string;
  newsItemIds: string[];
  isPageLoading: boolean;
  hasActiveItemRequest: boolean;
  onBusyChange: (isBusy: boolean) => void;
  onResults: (results: NewsAiBatchClientResult[], revision: number) => void;
};

export function NewsAiBatchControls({
  pageIdentity,
  newsItemIds,
  isPageLoading,
  hasActiveItemRequest,
  onBusyChange,
  onResults,
}: Props) {
  const { locale, t } = useTranslation();
  const disabledReasonId = useId();
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [summary, setSummary] = useState<AiNewsAnalysisBatchSummary>();
  const [errorCode, setErrorCode] = useState<AppErrorCode>();

  useEffect(
    () => () => {
      requestIdRef.current += 1;
      abortControllerRef.current?.abort();
      onBusyChange(false);
    },
    [onBusyChange],
  );

  const exceedsLimit = newsItemIds.length > MAX_AI_NEWS_BATCH_SIZE;
  const canAnalyze = canAnalyzeNewsPage(
    newsItemIds.length,
    MAX_AI_NEWS_BATCH_SIZE,
  );
  const disabled =
    isBusy || isPageLoading || hasActiveItemRequest || !canAnalyze;
  const hasDisabledReason = exceedsLimit || hasActiveItemRequest;

  async function runBatchAnalysis() {
    if (disabled) return;
    if (!window.confirm(t("news.ai.batch.confirm"))) return;

    const requestId = ++requestIdRef.current;
    const requestedPageIdentity = pageIdentity;
    const controller = new AbortController();
    abortControllerRef.current?.abort();
    abortControllerRef.current = controller;
    setIsBusy(true);
    setSummary(undefined);
    setErrorCode(undefined);
    onBusyChange(true);

    try {
      const response = await requestNewsAiBatchAnalysis({
        newsItemIds,
        analysisLocale: locale,
        signal: controller.signal,
      });
      if (
        !isCurrentNewsAiBatchResponse({
          requestId,
          currentRequestId: requestIdRef.current,
          pageIdentity: requestedPageIdentity,
          currentPageIdentity: pageIdentity,
        })
      ) return;
      setSummary(response.summary);
      onResults(response.results, requestId);
    } catch (error) {
      if (
        !isCurrentNewsAiBatchResponse({
          requestId,
          currentRequestId: requestIdRef.current,
          pageIdentity: requestedPageIdentity,
          currentPageIdentity: pageIdentity,
        })
      ) return;
      if (error instanceof Error && error.name === "AbortError") return;
      setErrorCode(
        error instanceof NewsAiAnalysisClientError
          ? error.code
          : "AI_ANALYSIS_FAILED",
      );
    } finally {
      if (
        isCurrentNewsAiBatchResponse({
          requestId,
          currentRequestId: requestIdRef.current,
          pageIdentity: requestedPageIdentity,
          currentPageIdentity: pageIdentity,
        })
      ) {
        abortControllerRef.current = null;
        setIsBusy(false);
        onBusyChange(false);
      }
    }
  }

  return (
    <div className="min-w-0 sm:max-w-md">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void runBatchAnalysis()}
          disabled={disabled}
          aria-busy={isBusy}
          aria-describedby={hasDisabledReason ? disabledReasonId : undefined}
          className="inline-flex max-w-full items-center justify-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2 text-sm font-semibold text-teal-800 hover:border-teal-300 hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55"
        >
          {isBusy ? (
            <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="size-4 shrink-0" aria-hidden="true" />
          )}
          {t(isBusy ? "news.ai.batch.analyzing" : "news.ai.batch.analyze")}
        </button>
        {errorCode ? (
          <button
            type="button"
            onClick={() => void runBatchAnalysis()}
            disabled={isBusy || isPageLoading || hasActiveItemRequest || !canAnalyze}
            className="text-sm font-semibold text-teal-800 hover:text-teal-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-55"
          >
            {t("news.ai.batch.retry")}
          </button>
        ) : null}
      </div>

      {exceedsLimit ? (
        <p id={disabledReasonId} className="mt-2 text-xs leading-5 text-slate-500">
          {t("news.ai.batch.limit")}
        </p>
      ) : hasActiveItemRequest ? (
        <p id={disabledReasonId} className="mt-2 text-xs leading-5 text-slate-500">
          {t("news.ai.batch.itemBusy")}
        </p>
      ) : null}

      {errorCode ? (
        <p className="mt-2 text-sm leading-5 text-rose-700" role="alert">
          {t(ERROR_TRANSLATION_KEYS[errorCode])}
        </p>
      ) : null}

      {summary ? (
        <div className="mt-2 space-y-1 text-xs leading-5 text-slate-600" role="status">
          <p>
            {formatNewsAiBatchSummary(
              t("news.ai.batch.summary"),
              summary,
              locale,
            )}
          </p>
          <p>{formatNewsAiBatchTokens(t("news.ai.batch.tokens"), summary, locale)}</p>
        </div>
      ) : null}
    </div>
  );
}

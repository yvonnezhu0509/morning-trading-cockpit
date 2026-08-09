import {
  mapNewsAiAnalysisRow,
  NewsAiAnalysisClientError,
  type NewsAiAnalysisResponse,
} from "@/lib/ai-news-analysis/client";
import { isAppErrorCode, type AppErrorCode } from "@/lib/app-errors";
import type {
  AiNewsAnalysisBatchSummary,
  AiNewsAnalysisLocale,
} from "@/types/ai-news-analysis";

export type NewsAiBatchClientResult =
  | {
      newsItemId: string;
      status: "succeeded" | "cached";
      response: NewsAiAnalysisResponse;
    }
  | {
      newsItemId: string;
      status: "failed";
      errorCode: AppErrorCode;
    };

export type NewsAiBatchClientResponse = {
  summary: AiNewsAnalysisBatchSummary;
  results: NewsAiBatchClientResult[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 0;
}

function responseErrorCode(value: unknown): AppErrorCode {
  if (!isRecord(value)) return "AI_ANALYSIS_FAILED";
  return isAppErrorCode(value.code) ? value.code : "AI_ANALYSIS_FAILED";
}

function mapBatchResponse(
  value: unknown,
  requestedIds: readonly string[],
  requestedLocale: AiNewsAnalysisLocale,
): NewsAiBatchClientResponse | null {
  if (
    !isRecord(value) ||
    value.ok !== true ||
    (value.run !== null && !isRecord(value.run)) ||
    !isRecord(value.summary) ||
    !Array.isArray(value.results) ||
    value.results.length !== requestedIds.length
  ) return null;

  const summary = value.summary;
  if (
    !isNonNegativeInteger(summary.requestedCount) ||
    !isNonNegativeInteger(summary.succeededCount) ||
    !isNonNegativeInteger(summary.skippedCount) ||
    !isNonNegativeInteger(summary.failedCount) ||
    !isNonNegativeInteger(summary.inputTokens) ||
    !isNonNegativeInteger(summary.outputTokens) ||
    summary.requestedCount !== requestedIds.length ||
    summary.requestedCount !==
      summary.succeededCount + summary.skippedCount + summary.failedCount
  ) return null;

  const results: NewsAiBatchClientResult[] = [];
  for (let index = 0; index < value.results.length; index += 1) {
    const result = value.results[index];
    const expectedNewsItemId = requestedIds[index];
    if (
      !isRecord(result) ||
      result.newsItemId !== expectedNewsItemId ||
      typeof result.newsItemId !== "string"
    ) return null;

    if (result.status === "failed") {
      if (result.cached !== false || !isAppErrorCode(result.errorCode)) return null;
      results.push({
        newsItemId: result.newsItemId,
        status: "failed",
        errorCode: result.errorCode,
      });
      continue;
    }

    if (
      (result.status !== "succeeded" && result.status !== "cached") ||
      result.cached !== (result.status === "cached") ||
      !isRecord(result.analysis) ||
      result.analysis.news_item_id !== result.newsItemId
    ) return null;
    const analysis = mapNewsAiAnalysisRow(result.analysis, requestedLocale);
    if (!analysis) return null;
    results.push({
      newsItemId: result.newsItemId,
      status: result.status,
      response: { cached: result.status === "cached", analysis },
    });
  }

  const succeededCount = results.filter((result) => result.status === "succeeded").length;
  const skippedCount = results.filter((result) => result.status === "cached").length;
  const failedCount = results.filter((result) => result.status === "failed").length;
  if (
    summary.succeededCount !== succeededCount ||
    summary.skippedCount !== skippedCount ||
    summary.failedCount !== failedCount
  ) return null;

  return {
    summary: summary as AiNewsAnalysisBatchSummary,
    results,
  };
}

export async function requestNewsAiBatchAnalysis(input: {
  newsItemIds: string[];
  analysisLocale: AiNewsAnalysisLocale;
  signal: AbortSignal;
}): Promise<NewsAiBatchClientResponse> {
  try {
    const response = await fetch("/api/ai/news/analyze-batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      signal: input.signal,
      body: JSON.stringify({
        newsItemIds: input.newsItemIds,
        analysisLocale: input.analysisLocale,
        force: false,
      }),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new NewsAiAnalysisClientError(responseErrorCode(payload));
    const mapped = mapBatchResponse(payload, input.newsItemIds, input.analysisLocale);
    if (!mapped) throw new NewsAiAnalysisClientError("AI_ANALYSIS_FAILED");
    return mapped;
  } catch (error) {
    if (error instanceof NewsAiAnalysisClientError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new NewsAiAnalysisClientError("NETWORK_ERROR");
  }
}

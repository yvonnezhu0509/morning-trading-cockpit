import "server-only";

import {
  completeAnalysisRun,
  createAnalysisRun,
  getAiNewsAnalysisContext,
} from "@/lib/ai-news-analysis/analysis-supabase";
import {
  analyzeNewsItemCore,
  findValidCachedNewsAnalysis,
  prepareNewsItemAnalysis,
  recordPreparedNewsAnalysisFailure,
  type PreparedNewsAnalysis,
} from "@/lib/ai-news-analysis/analysis-service";
import {
  getAiNewsBatchRunStatus,
  restoreBatchResultOrder,
  runAiNewsWorkerPool,
} from "@/lib/ai-news-analysis/batch";
import {
  AI_NEWS_BATCH_CONCURRENCY,
  getNewsAnalysisModel,
  NEWS_ANALYSIS_PROMPT_VERSION,
} from "@/lib/ai-news-analysis/constants";
import {
  normalizeAiNewsAnalysisError,
  type AiNewsAnalysisErrorCode,
} from "@/lib/ai-news-analysis/errors";
import type {
  AiNewsAnalysisBatchResult,
  AiNewsAnalysisBatchSummary,
  AiNewsAnalysisLocale,
  AnalyzeAiNewsBatchResult,
} from "@/types/ai-news-analysis";

type BatchPreflightResult =
  | {
      kind: "cached";
      inputIndex: number;
      result: AiNewsAnalysisBatchResult;
    }
  | {
      kind: "pending";
      inputIndex: number;
      newsItemId: string;
      prepared: PreparedNewsAnalysis;
    }
  | {
      kind: "failed";
      inputIndex: number;
      result: AiNewsAnalysisBatchResult;
    };

type BatchWorkerResult = {
  inputIndex: number;
  result: AiNewsAnalysisBatchResult;
  inputTokens: number;
  outputTokens: number;
};

const STOP_BATCH_ERROR_CODES = new Set<AiNewsAnalysisErrorCode>([
  "OPENAI_NOT_CONFIGURED",
  "AI_ANALYSIS_RATE_LIMITED",
]);

function failedResult(
  newsItemId: string,
  errorCode: AiNewsAnalysisErrorCode,
): AiNewsAnalysisBatchResult {
  return { newsItemId, status: "failed", cached: false, errorCode };
}

function summarizeBatch(
  results: readonly AiNewsAnalysisBatchResult[],
  workerResults: readonly BatchWorkerResult[],
): AiNewsAnalysisBatchSummary {
  return {
    requestedCount: results.length,
    succeededCount: results.filter((result) => result.status === "succeeded").length,
    skippedCount: results.filter((result) => result.status === "cached").length,
    failedCount: results.filter((result) => result.status === "failed").length,
    inputTokens: workerResults.reduce((sum, result) => sum + result.inputTokens, 0),
    outputTokens: workerResults.reduce((sum, result) => sum + result.outputTokens, 0),
  };
}

export async function analyzeNewsBatch(input: {
  newsItemIds: string[];
  analysisLocale: AiNewsAnalysisLocale;
  force: boolean;
}): Promise<AnalyzeAiNewsBatchResult> {
  const context = await getAiNewsAnalysisContext();
  const model = getNewsAnalysisModel();

  const preflightResults = await Promise.all(
    input.newsItemIds.map(async (newsItemId, inputIndex): Promise<BatchPreflightResult> => {
      try {
        const prepared = await prepareNewsItemAnalysis(context, {
          newsItemId,
          analysisLocale: input.analysisLocale,
          model,
        });
        const cached = await findValidCachedNewsAnalysis(
          context,
          prepared,
          input.force,
        );
        if (cached) {
          return {
            kind: "cached",
            inputIndex,
            result: { newsItemId, status: "cached", cached: true, analysis: cached },
          };
        }
        return { kind: "pending", inputIndex, newsItemId, prepared };
      } catch (error) {
        const normalized = normalizeAiNewsAnalysisError(error);
        return {
          kind: "failed",
          inputIndex,
          result: failedResult(newsItemId, normalized.code),
        };
      }
    }),
  );

  if (preflightResults.every((result) => result.kind === "cached")) {
    const results = preflightResults.map((result) => result.result);
    return {
      ok: true,
      run: null,
      summary: {
        requestedCount: results.length,
        succeededCount: 0,
        skippedCount: results.length,
        failedCount: 0,
        inputTokens: 0,
        outputTokens: 0,
      },
      results,
    };
  }

  const run = await createAnalysisRun(context, {
    model,
    promptVersion: NEWS_ANALYSIS_PROMPT_VERSION,
    requestedCount: input.newsItemIds.length,
    startedAt: new Date().toISOString(),
  });
  const pendingItems = preflightResults.filter(
    (result): result is Extract<BatchPreflightResult, { kind: "pending" }> =>
      result.kind === "pending",
  );

  const workerResults = await runAiNewsWorkerPool(
    pendingItems,
    async (item): Promise<BatchWorkerResult> => {
      try {
        const analyzed = await analyzeNewsItemCore(context, item.prepared, run.id);
        return {
          inputIndex: item.inputIndex,
          result: {
            newsItemId: item.newsItemId,
            status: "succeeded",
            cached: false,
            analysis: analyzed.analysis,
          },
          inputTokens: analyzed.inputTokens,
          outputTokens: analyzed.outputTokens,
        };
      } catch (error) {
        const normalized = normalizeAiNewsAnalysisError(error);
        return {
          inputIndex: item.inputIndex,
          result: failedResult(item.newsItemId, normalized.code),
          inputTokens: normalized.inputTokens,
          outputTokens: normalized.outputTokens,
        };
      }
    },
    {
      concurrency: AI_NEWS_BATCH_CONCURRENCY,
      shouldStop: (result) =>
        result.result.status === "failed" &&
        STOP_BATCH_ERROR_CODES.has(result.result.errorCode as AiNewsAnalysisErrorCode),
      createStoppedResult: async (item, _index, stopResult) => {
        const errorCode =
          stopResult.result.status === "failed"
            ? (stopResult.result.errorCode as AiNewsAnalysisErrorCode)
            : "AI_ANALYSIS_FAILED";
        try {
          await recordPreparedNewsAnalysisFailure(context, item.prepared, {
            analysisRunId: run.id,
            errorCode,
            inputTokens: 0,
            outputTokens: 0,
            analyzedAt: new Date().toISOString(),
          });
        } catch {
          // Preserve the system-level stop code and do not expose database details.
        }
        return {
          inputIndex: item.inputIndex,
          result: failedResult(item.newsItemId, errorCode),
          inputTokens: 0,
          outputTokens: 0,
        };
      },
    },
  );

  const indexedResults = [
    ...preflightResults.flatMap((result) =>
      result.kind === "pending"
        ? []
        : [{ inputIndex: result.inputIndex, value: result.result }],
    ),
    ...workerResults.map((result) => ({
      inputIndex: result.inputIndex,
      value: result.result,
    })),
  ];
  const results = restoreBatchResultOrder(input.newsItemIds.length, indexedResults);
  const summary = summarizeBatch(results, workerResults);
  const status = getAiNewsBatchRunStatus(summary);
  const firstFailure = results.find(
    (result): result is Extract<AiNewsAnalysisBatchResult, { status: "failed" }> =>
      result.status === "failed",
  );
  const completedRun = await completeAnalysisRun(context, run.id, {
    status,
    succeededCount: summary.succeededCount,
    skippedCount: summary.skippedCount,
    failedCount: summary.failedCount,
    inputTokens: summary.inputTokens,
    outputTokens: summary.outputTokens,
    errorCode: firstFailure?.errorCode ?? null,
    completedAt: new Date().toISOString(),
  });

  return { ok: true, run: completedRun, summary, results };
}

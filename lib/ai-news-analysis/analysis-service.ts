import "server-only";

import {
  createAnalysisRun,
  completeAnalysisRun,
  findCachedAnalysis,
  getAiNewsAnalysisContext,
  getOwnedNewsItem,
  listTickerCompanyNames,
  upsertFailedAnalysis,
  upsertSucceededAnalysis,
  type AiNewsAnalysisContext,
} from "@/lib/ai-news-analysis/analysis-supabase";
import {
  getNewsAnalysisModel,
  NEWS_ANALYSIS_PROMPT_VERSION,
} from "@/lib/ai-news-analysis/constants";
import {
  AiNewsAnalysisError,
  normalizeAiNewsAnalysisError,
} from "@/lib/ai-news-analysis/errors";
import { createAiNewsInputHash } from "@/lib/ai-news-analysis/input-hash";
import { generateAiNewsAnalysis } from "@/lib/ai-news-analysis/openai-analysis";
import type { AiNewsAnalysis, AiNewsAnalysisLocale } from "@/types/ai-news-analysis";

export type AnalyzeSingleNewsResult = {
  ok: true;
  cached: boolean;
  analysis: AiNewsAnalysis;
};

async function bestEffortFailRun(
  context: AiNewsAnalysisContext,
  runId: string,
  error: AiNewsAnalysisError,
  completedAt: string,
): Promise<void> {
  try {
    await completeAnalysisRun(context, runId, {
      status: "failed",
      inputTokens: error.inputTokens,
      outputTokens: error.outputTokens,
      errorCode: error.code,
      completedAt,
    });
  } catch {
    // The API still returns a stable persistence code; raw database errors stay server-side.
  }
}

export async function analyzeSingleNewsItem(input: {
  newsItemId: string;
  analysisLocale: AiNewsAnalysisLocale;
  force: boolean;
}): Promise<AnalyzeSingleNewsResult> {
  const context = await getAiNewsAnalysisContext();
  const news = await getOwnedNewsItem(context, input.newsItemId);
  const tickerCompanyNames = await listTickerCompanyNames(context, news.tickers);
  const model = getNewsAnalysisModel();
  const identity = {
    newsItemId: news.id,
    model,
    promptVersion: NEWS_ANALYSIS_PROMPT_VERSION,
    analysisLocale: input.analysisLocale,
  };
  const inputHash = createAiNewsInputHash({
    ...news,
    tickerCompanyNames,
    model,
    promptVersion: NEWS_ANALYSIS_PROMPT_VERSION,
    analysisLocale: input.analysisLocale,
  });
  const cached = await findCachedAnalysis(context, identity);

  if (
    !input.force &&
    cached?.status === "succeeded" &&
    cached.input_hash === inputHash
  ) {
    return { ok: true, cached: true, analysis: cached };
  }

  const startedAt = new Date().toISOString();
  const runId = await createAnalysisRun(context, {
    model,
    promptVersion: NEWS_ANALYSIS_PROMPT_VERSION,
    startedAt,
  });

  let generated: Awaited<ReturnType<typeof generateAiNewsAnalysis>>;
  try {
    generated = await generateAiNewsAnalysis({
      news,
      tickerCompanyNames,
      locale: input.analysisLocale,
      model,
    });
  } catch (error) {
    const analysisError = normalizeAiNewsAnalysisError(error);
    const completedAt = new Date().toISOString();
    try {
      await upsertFailedAnalysis(context, {
        ...identity,
        analysisRunId: runId,
        inputHash,
        inputTokens: analysisError.inputTokens,
        outputTokens: analysisError.outputTokens,
        analyzedAt: completedAt,
        errorCode: analysisError.code,
      });
      await completeAnalysisRun(context, runId, {
        status: "failed",
        inputTokens: analysisError.inputTokens,
        outputTokens: analysisError.outputTokens,
        errorCode: analysisError.code,
        completedAt,
      });
    } catch {
      await bestEffortFailRun(
        context,
        runId,
        new AiNewsAnalysisError("AI_ANALYSIS_PERSISTENCE_FAILED"),
        completedAt,
      );
      throw new AiNewsAnalysisError("AI_ANALYSIS_PERSISTENCE_FAILED");
    }
    throw analysisError;
  }

  const completedAt = new Date().toISOString();
  try {
    const analysis = await upsertSucceededAnalysis(context, {
      ...identity,
      analysisRunId: runId,
      inputHash,
      inputTokens: generated.inputTokens,
      outputTokens: generated.outputTokens,
      analyzedAt: completedAt,
      output: generated.output,
    });
    await completeAnalysisRun(context, runId, {
      status: "succeeded",
      inputTokens: generated.inputTokens,
      outputTokens: generated.outputTokens,
      errorCode: null,
      completedAt,
    });
    return { ok: true, cached: false, analysis };
  } catch {
    await bestEffortFailRun(
      context,
      runId,
      new AiNewsAnalysisError(
        "AI_ANALYSIS_PERSISTENCE_FAILED",
        generated.inputTokens,
        generated.outputTokens,
      ),
      completedAt,
    );
    throw new AiNewsAnalysisError("AI_ANALYSIS_PERSISTENCE_FAILED");
  }
}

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
  type OwnedNewsItem,
} from "@/lib/ai-news-analysis/analysis-supabase";
import {
  getNewsAnalysisModel,
  NEWS_ANALYSIS_PROMPT_VERSION,
} from "@/lib/ai-news-analysis/constants";
import {
  AiNewsAnalysisError,
  normalizeAiNewsAnalysisError,
  type AiNewsAnalysisErrorCode,
} from "@/lib/ai-news-analysis/errors";
import type { TickerCompanyName } from "@/lib/ai-news-analysis/grounding";
import { createAiNewsInputHash } from "@/lib/ai-news-analysis/input-hash";
import { generateAiNewsAnalysis } from "@/lib/ai-news-analysis/openai-analysis";
import type {
  AiNewsAnalysis,
  AiNewsAnalysisLocale,
} from "@/types/ai-news-analysis";

export type AnalyzeSingleNewsResult = {
  ok: true;
  cached: boolean;
  analysis: AiNewsAnalysis;
};

type AnalysisIdentity = {
  newsItemId: string;
  model: string;
  promptVersion: string;
  analysisLocale: AiNewsAnalysisLocale;
};

export type PreparedNewsAnalysis = {
  news: OwnedNewsItem;
  tickerCompanyNames: TickerCompanyName[];
  identity: AnalysisIdentity;
  inputHash: string;
};

export type AnalyzeNewsItemCoreResult = {
  analysis: AiNewsAnalysis;
  inputTokens: number;
  outputTokens: number;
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
      succeededCount: 0,
      skippedCount: 0,
      failedCount: 1,
      inputTokens: error.inputTokens,
      outputTokens: error.outputTokens,
      errorCode: error.code,
      completedAt,
    });
  } catch {
    // The API returns a stable persistence code; raw database errors stay server-side.
  }
}

export async function prepareNewsItemAnalysis(
  context: AiNewsAnalysisContext,
  input: {
    newsItemId: string;
    analysisLocale: AiNewsAnalysisLocale;
    model: string;
  },
): Promise<PreparedNewsAnalysis> {
  const news = await getOwnedNewsItem(context, input.newsItemId);
  const tickerCompanyNames = await listTickerCompanyNames(context, news.tickers);
  const identity: AnalysisIdentity = {
    newsItemId: news.id,
    model: input.model,
    promptVersion: NEWS_ANALYSIS_PROMPT_VERSION,
    analysisLocale: input.analysisLocale,
  };
  const inputHash = createAiNewsInputHash({
    ...news,
    tickerCompanyNames,
    model: input.model,
    promptVersion: NEWS_ANALYSIS_PROMPT_VERSION,
    analysisLocale: input.analysisLocale,
  });
  return { news, tickerCompanyNames, identity, inputHash };
}

export async function findValidCachedNewsAnalysis(
  context: AiNewsAnalysisContext,
  prepared: PreparedNewsAnalysis,
  force: boolean,
): Promise<AiNewsAnalysis | null> {
  if (force) return null;
  const cached = await findCachedAnalysis(context, prepared.identity);
  return cached?.status === "succeeded" && cached.input_hash === prepared.inputHash
    ? cached
    : null;
}

export async function recordPreparedNewsAnalysisFailure(
  context: AiNewsAnalysisContext,
  prepared: PreparedNewsAnalysis,
  input: {
    analysisRunId: string;
    errorCode: AiNewsAnalysisErrorCode;
    inputTokens: number;
    outputTokens: number;
    analyzedAt: string;
  },
): Promise<void> {
  await upsertFailedAnalysis(context, {
    ...prepared.identity,
    analysisRunId: input.analysisRunId,
    inputHash: prepared.inputHash,
    inputTokens: input.inputTokens,
    outputTokens: input.outputTokens,
    analyzedAt: input.analyzedAt,
    errorCode: input.errorCode,
  });
}

export async function analyzeNewsItemCore(
  context: AiNewsAnalysisContext,
  prepared: PreparedNewsAnalysis,
  analysisRunId: string,
): Promise<AnalyzeNewsItemCoreResult> {
  let generated: Awaited<ReturnType<typeof generateAiNewsAnalysis>>;
  try {
    generated = await generateAiNewsAnalysis({
      news: prepared.news,
      tickerCompanyNames: prepared.tickerCompanyNames,
      locale: prepared.identity.analysisLocale,
      model: prepared.identity.model,
    });
  } catch (error) {
    const analysisError = normalizeAiNewsAnalysisError(error);
    try {
      await recordPreparedNewsAnalysisFailure(context, prepared, {
        analysisRunId,
        inputTokens: analysisError.inputTokens,
        outputTokens: analysisError.outputTokens,
        analyzedAt: new Date().toISOString(),
        errorCode: analysisError.code,
      });
    } catch {
      throw new AiNewsAnalysisError(
        "AI_ANALYSIS_PERSISTENCE_FAILED",
        analysisError.inputTokens,
        analysisError.outputTokens,
      );
    }
    throw analysisError;
  }

  try {
    const analysis = await upsertSucceededAnalysis(context, {
      ...prepared.identity,
      analysisRunId,
      inputHash: prepared.inputHash,
      inputTokens: generated.inputTokens,
      outputTokens: generated.outputTokens,
      analyzedAt: new Date().toISOString(),
      output: generated.output,
    });
    return {
      analysis,
      inputTokens: generated.inputTokens,
      outputTokens: generated.outputTokens,
    };
  } catch {
    throw new AiNewsAnalysisError(
      "AI_ANALYSIS_PERSISTENCE_FAILED",
      generated.inputTokens,
      generated.outputTokens,
    );
  }
}

export async function analyzeSingleNewsItem(input: {
  newsItemId: string;
  analysisLocale: AiNewsAnalysisLocale;
  force: boolean;
}): Promise<AnalyzeSingleNewsResult> {
  const context = await getAiNewsAnalysisContext();
  const model = getNewsAnalysisModel();
  const prepared = await prepareNewsItemAnalysis(context, { ...input, model });
  const cached = await findValidCachedNewsAnalysis(context, prepared, input.force);
  if (cached) return { ok: true, cached: true, analysis: cached };

  const startedAt = new Date().toISOString();
  const run = await createAnalysisRun(context, {
    model,
    promptVersion: NEWS_ANALYSIS_PROMPT_VERSION,
    requestedCount: 1,
    startedAt,
  });

  let analyzed: AnalyzeNewsItemCoreResult;
  try {
    analyzed = await analyzeNewsItemCore(context, prepared, run.id);
  } catch (error) {
    const analysisError = normalizeAiNewsAnalysisError(error);
    try {
      await completeAnalysisRun(context, run.id, {
        status: "failed",
        succeededCount: 0,
        skippedCount: 0,
        failedCount: 1,
        inputTokens: analysisError.inputTokens,
        outputTokens: analysisError.outputTokens,
        errorCode: analysisError.code,
        completedAt: new Date().toISOString(),
      });
    } catch {
      throw new AiNewsAnalysisError(
        "AI_ANALYSIS_PERSISTENCE_FAILED",
        analysisError.inputTokens,
        analysisError.outputTokens,
      );
    }
    throw analysisError;
  }

  try {
    await completeAnalysisRun(context, run.id, {
      status: "succeeded",
      succeededCount: 1,
      skippedCount: 0,
      failedCount: 0,
      inputTokens: analyzed.inputTokens,
      outputTokens: analyzed.outputTokens,
      errorCode: null,
      completedAt: new Date().toISOString(),
    });
  } catch {
    const persistenceError = new AiNewsAnalysisError(
      "AI_ANALYSIS_PERSISTENCE_FAILED",
      analyzed.inputTokens,
      analyzed.outputTokens,
    );
    await bestEffortFailRun(context, run.id, persistenceError, new Date().toISOString());
    throw persistenceError;
  }

  return { ok: true, cached: false, analysis: analyzed.analysis };
}

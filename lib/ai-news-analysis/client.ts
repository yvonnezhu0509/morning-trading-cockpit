import { isAppErrorCode, type AppErrorCode } from "@/lib/app-errors";
import { validateAiNewsAnalysisOutput } from "@/lib/ai-news-analysis/validator";
import type {
  AiNewsAnalysisLocale,
  AiNewsAnalysisOutput,
} from "@/types/ai-news-analysis";

export type NewsAiAnalysisView = AiNewsAnalysisOutput & {
  id: string;
  analysisLocale: AiNewsAnalysisLocale;
};

export type NewsAiAnalysisResponse = {
  cached: boolean;
  analysis: NewsAiAnalysisView;
};

export class NewsAiAnalysisClientError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "NewsAiAnalysisClientError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function responseErrorCode(value: unknown): AppErrorCode {
  if (!isRecord(value)) return "AI_ANALYSIS_FAILED";
  return isAppErrorCode(value.code) ? value.code : "AI_ANALYSIS_FAILED";
}

export function mapNewsAiAnalysisRow(
  value: unknown,
  requestedLocale: AiNewsAnalysisLocale,
): NewsAiAnalysisView | null {
  if (!isRecord(value)) return null;
  const row = value;
  if (
    typeof row.id !== "string" ||
    row.status !== "succeeded" ||
    row.analysis_locale !== requestedLocale
  ) return null;

  const validated = validateAiNewsAnalysisOutput({
    event_type: row.event_type,
    summary: row.summary,
    what_changed: row.what_changed,
    trading_relevance: row.trading_relevance,
    direction: row.direction,
    importance_score: row.importance_score,
    confidence_score: row.confidence_score,
    time_horizon: row.time_horizon,
    novelty: row.novelty,
    expected_volatility: row.expected_volatility,
    affected_tickers: row.affected_tickers,
    facts: row.facts,
    inferences: row.inferences,
    risks: row.risks,
    needs_review: row.needs_review,
  });
  if (!validated.ok) return null;

  return {
    id: row.id,
    analysisLocale: requestedLocale,
    ...validated.value,
  };
}

function mapSuccessResponse(
  value: unknown,
  requestedLocale: AiNewsAnalysisLocale,
): NewsAiAnalysisResponse | null {
  if (!isRecord(value) || value.ok !== true || typeof value.cached !== "boolean") return null;
  const analysis = mapNewsAiAnalysisRow(value.analysis, requestedLocale);
  return analysis ? { cached: value.cached, analysis } : null;
}

export async function requestNewsAiAnalysis(input: {
  newsItemId: string;
  analysisLocale: AiNewsAnalysisLocale;
  force: boolean;
  signal: AbortSignal;
}): Promise<NewsAiAnalysisResponse> {
  try {
    const response = await fetch("/api/ai/news/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      cache: "no-store",
      signal: input.signal,
      body: JSON.stringify({
        newsItemId: input.newsItemId,
        analysisLocale: input.analysisLocale,
        ...(input.force ? { force: true } : {}),
      }),
    });
    const payload: unknown = await response.json().catch(() => null);
    if (!response.ok) throw new NewsAiAnalysisClientError(responseErrorCode(payload));
    const mapped = mapSuccessResponse(payload, input.analysisLocale);
    if (!mapped) throw new NewsAiAnalysisClientError("AI_ANALYSIS_FAILED");
    return mapped;
  } catch (error) {
    if (error instanceof NewsAiAnalysisClientError) throw error;
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new NewsAiAnalysisClientError("NETWORK_ERROR");
  }
}

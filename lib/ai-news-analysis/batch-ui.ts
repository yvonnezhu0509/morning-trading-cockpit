import type {
  NewsAiAnalysisResponse,
} from "@/lib/ai-news-analysis/client";
import type {
  NewsAiBatchClientResult,
} from "@/lib/ai-news-analysis/batch-client";
import type { AiNewsAnalysisBatchSummary } from "@/types/ai-news-analysis";

export type NewsAiBatchCardUpdate = {
  revision: number;
  result: NewsAiBatchClientResult;
};

export function canAnalyzeNewsPage(itemCount: number, maxBatchSize: number): boolean {
  return Number.isInteger(itemCount) && itemCount > 0 && itemCount <= maxBatchSize;
}

export function indexNewsAiBatchResults(
  results: readonly NewsAiBatchClientResult[],
  revision: number,
): Record<string, NewsAiBatchCardUpdate> {
  const indexed: Record<string, NewsAiBatchCardUpdate> = {};
  for (const result of results) {
    indexed[result.newsItemId] = { revision, result };
  }
  return indexed;
}

export function applyNewsAiBatchResult(
  current: NewsAiAnalysisResponse | undefined,
  update: NewsAiBatchClientResult,
): NewsAiAnalysisResponse | undefined {
  return update.status === "failed" ? current : update.response;
}

export function isCurrentNewsAiBatchResponse(input: {
  requestId: number;
  currentRequestId: number;
  pageIdentity: string;
  currentPageIdentity: string;
}): boolean {
  return (
    input.requestId === input.currentRequestId &&
    input.pageIdentity === input.currentPageIdentity
  );
}

function formatTemplate(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) =>
    values[key] ?? match,
  );
}

export function formatNewsAiBatchSummary(
  template: string,
  summary: AiNewsAnalysisBatchSummary,
  locale: string,
): string {
  const number = new Intl.NumberFormat(locale);
  return formatTemplate(template, {
    requested: number.format(summary.requestedCount),
    succeeded: number.format(summary.succeededCount),
    cached: number.format(summary.skippedCount),
    failed: number.format(summary.failedCount),
  });
}

export function formatNewsAiBatchTokens(
  template: string,
  summary: AiNewsAnalysisBatchSummary,
  locale: string,
): string {
  const number = new Intl.NumberFormat(locale);
  return formatTemplate(template, {
    input: number.format(summary.inputTokens),
    output: number.format(summary.outputTokens),
  });
}

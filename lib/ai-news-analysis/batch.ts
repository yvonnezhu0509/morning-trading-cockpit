import type {
  AiNewsAnalysisBatchSummary,
  AiNewsAnalysisRunStatus,
} from "@/types/ai-news-analysis";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AiNewsBatchValidationErrorCode =
  | "INVALID_AI_BATCH_REQUEST"
  | "AI_BATCH_TOO_LARGE";

export class AiNewsBatchValidationError extends Error {
  readonly code: AiNewsBatchValidationErrorCode;

  constructor(code: AiNewsBatchValidationErrorCode) {
    super(code);
    this.name = "AiNewsBatchValidationError";
    this.code = code;
  }
}

export function normalizeAiNewsBatchIds(
  value: unknown,
  maxBatchSize: number,
): string[] {
  if (!Array.isArray(value)) {
    throw new AiNewsBatchValidationError("INVALID_AI_BATCH_REQUEST");
  }

  const normalized: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") {
      throw new AiNewsBatchValidationError("INVALID_AI_BATCH_REQUEST");
    }
    const newsItemId = item.trim();
    if (!newsItemId) continue;
    if (!UUID_PATTERN.test(newsItemId)) {
      throw new AiNewsBatchValidationError("INVALID_AI_BATCH_REQUEST");
    }
    const identity = newsItemId.toLowerCase();
    if (seen.has(identity)) continue;
    seen.add(identity);
    normalized.push(newsItemId);
  }

  if (normalized.length === 0) {
    throw new AiNewsBatchValidationError("INVALID_AI_BATCH_REQUEST");
  }
  if (normalized.length > maxBatchSize) {
    throw new AiNewsBatchValidationError("AI_BATCH_TOO_LARGE");
  }
  return normalized;
}

export function getAiNewsBatchRunStatus(
  summary: Pick<
    AiNewsAnalysisBatchSummary,
    "requestedCount" | "succeededCount" | "skippedCount" | "failedCount"
  >,
): Exclude<AiNewsAnalysisRunStatus, "running"> {
  const completedCount =
    summary.succeededCount + summary.skippedCount + summary.failedCount;
  if (summary.requestedCount < 1 || completedCount !== summary.requestedCount) {
    throw new Error("Invalid AI news batch counts");
  }
  if (summary.failedCount === 0) return "succeeded";
  if (summary.failedCount === summary.requestedCount) return "failed";
  return "partially_succeeded";
}

export function restoreBatchResultOrder<T>(
  itemCount: number,
  indexedResults: ReadonlyArray<{ inputIndex: number; value: T }>,
): T[] {
  if (itemCount < 0 || indexedResults.length !== itemCount) {
    throw new Error("Invalid AI news batch result count");
  }

  const ordered: Array<T | undefined> = new Array(itemCount);
  for (const { inputIndex, value } of indexedResults) {
    if (
      !Number.isInteger(inputIndex) ||
      inputIndex < 0 ||
      inputIndex >= itemCount ||
      ordered[inputIndex] !== undefined
    ) {
      throw new Error("Invalid AI news batch result index");
    }
    ordered[inputIndex] = value;
  }

  if (ordered.some((value) => value === undefined)) {
    throw new Error("Incomplete AI news batch results");
  }
  return ordered as T[];
}

type WorkerPoolOptions<T, R> = {
  concurrency: number;
  shouldStop?: (result: R) => boolean;
  createStoppedResult?: (item: T, index: number, stopResult: R) => R | Promise<R>;
};

export async function runAiNewsWorkerPool<T, R>(
  items: readonly T[],
  worker: (item: T, index: number) => Promise<R>,
  options: WorkerPoolOptions<T, R>,
): Promise<R[]> {
  if (items.length === 0) return [];

  const concurrency = options.concurrency;
  if (!Number.isInteger(concurrency) || concurrency < 1) {
    throw new Error("AI news worker concurrency must be a positive integer");
  }

  const results: R[] = new Array(items.length);
  let nextIndex = 0;
  let stopped = false;
  let stopResult: R | undefined;

  async function runWorker(): Promise<void> {
    while (true) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) return;

      if (stopped && stopResult !== undefined && options.createStoppedResult) {
        results[index] = await options.createStoppedResult(
          items[index],
          index,
          stopResult,
        );
        continue;
      }

      const result = await worker(items[index], index);
      results[index] = result;
      if (!stopped && options.shouldStop?.(result)) {
        stopped = true;
        stopResult = result;
      }
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(concurrency, items.length) },
      () => runWorker(),
    ),
  );
  return results;
}

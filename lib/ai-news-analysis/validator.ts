import type { AiNewsAnalysisOutput } from "@/types/ai-news-analysis";

const directions = new Set(["bullish", "bearish", "mixed", "neutral", "unclear"]);
const timeHorizons = new Set([
  "intraday",
  "one_to_three_days",
  "one_to_two_weeks",
  "longer_term",
  "unclear",
]);
const novelties = new Set([
  "new_development",
  "follow_up",
  "repeated_background",
  "unclear",
]);
const volatilities = new Set(["low", "medium", "high", "unclear"]);
const requiredKeys = [
  "event_type",
  "summary",
  "what_changed",
  "trading_relevance",
  "direction",
  "importance_score",
  "confidence_score",
  "time_horizon",
  "novelty",
  "expected_volatility",
  "affected_tickers",
  "facts",
  "inferences",
  "risks",
  "needs_review",
] as const;

export type AiNewsValidationResult =
  | { ok: true; value: AiNewsAnalysisOutput }
  | { ok: false };

function isScore(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100;
}

function cleanTextArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) return null;
  return [...new Set(value.map((item) => item.trim()).filter(Boolean))];
}

export function normalizeTickerSymbols(values: readonly string[]): string[] {
  const normalized = values
    .map((value) => value.trim().toUpperCase())
    .filter((value) => /^[A-Z][A-Z0-9.-]{0,9}$/.test(value));
  return [...new Set(normalized)];
}

export function validateAiNewsAnalysisOutput(value: unknown): AiNewsValidationResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false };
  const row = value as Record<string, unknown>;
  if (
    Object.keys(row).length !== requiredKeys.length ||
    !requiredKeys.every((key) => Object.hasOwn(row, key))
  ) return { ok: false };

  const textFields = ["event_type", "summary", "what_changed", "trading_relevance"] as const;
  if (!textFields.every((key) => typeof row[key] === "string" && row[key].trim())) {
    return { ok: false };
  }
  if (typeof row.direction !== "string" || !directions.has(row.direction)) return { ok: false };
  if (typeof row.time_horizon !== "string" || !timeHorizons.has(row.time_horizon)) {
    return { ok: false };
  }
  if (typeof row.novelty !== "string" || !novelties.has(row.novelty)) return { ok: false };
  if (
    typeof row.expected_volatility !== "string" ||
    !volatilities.has(row.expected_volatility)
  ) return { ok: false };
  if (!isScore(row.importance_score) || !isScore(row.confidence_score)) return { ok: false };
  if (typeof row.needs_review !== "boolean") return { ok: false };

  const affectedTickers = cleanTextArray(row.affected_tickers);
  const facts = cleanTextArray(row.facts);
  const inferences = cleanTextArray(row.inferences);
  const risks = cleanTextArray(row.risks);
  if (!affectedTickers || !facts || !inferences || !risks) return { ok: false };

  return {
    ok: true,
    value: {
      event_type: (row.event_type as string).trim(),
      summary: (row.summary as string).trim(),
      what_changed: (row.what_changed as string).trim(),
      trading_relevance: (row.trading_relevance as string).trim(),
      direction: row.direction as AiNewsAnalysisOutput["direction"],
      importance_score: row.importance_score,
      confidence_score: row.confidence_score,
      time_horizon: row.time_horizon as AiNewsAnalysisOutput["time_horizon"],
      novelty: row.novelty as AiNewsAnalysisOutput["novelty"],
      expected_volatility:
        row.expected_volatility as AiNewsAnalysisOutput["expected_volatility"],
      affected_tickers: normalizeTickerSymbols(affectedTickers),
      facts,
      inferences,
      risks,
      needs_review: row.needs_review,
    },
  };
}

export function isAiNewsAnalysisOutput(value: unknown): value is AiNewsAnalysisOutput {
  return validateAiNewsAnalysisOutput(value).ok;
}

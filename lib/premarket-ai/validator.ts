import type { PremarketAiDraft, PremarketAiSourceType } from "@/types/premarket-ai";

const ROOT_KEYS = ["market_regime", "executive_summary", "focus_themes", "market_risks", "focus_stocks", "unresolved_questions", "cross_checks"] as const;
const REGIME_KEYS = ["label", "confidence_score", "rationale"] as const;
const THEME_KEYS = ["theme", "why_it_matters", "related_tickers", "importance_score"] as const;
const RISK_KEYS = ["risk", "evidence", "affected_tickers"] as const;
const STOCK_KEYS = ["ticker", "classification", "directional_bias", "priority_score", "catalyst", "what_changed", "bullish_case", "bearish_case", "confirmation_trigger", "invalidation", "do_not_trade_condition", "evidence_summary", "source_types", "confidence_score"] as const;
const REGIMES = new Set(["risk_on", "risk_off", "mixed", "event_driven", "unclear"]);
const CLASSIFICATIONS = new Set(["focus", "watch", "background"]);
const DIRECTIONS = new Set(["bullish", "bearish", "mixed", "neutral", "unclear"]);
const SOURCE_TYPES = new Set<PremarketAiSourceType>(["news", "user_observation", "existing_plan"]);

export type PremarketAiValidationResult =
  | { ok: true; value: PremarketAiDraft }
  | { ok: false };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).length === keys.length && keys.every((key) => Object.hasOwn(value, key));
}

function cleanText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function cleanTextArray(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) return null;
  return [...new Set(value.map((item) => item.trim()).filter(Boolean))];
}

function score(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100
    ? value
    : null;
}

function normalizeTickerValues(values: readonly string[]): string[] {
  return [...new Set(values.map((value) => value.trim().toUpperCase()).filter((value) => /^[A-Z][A-Z0-9.-]{0,9}$/.test(value)))];
}

export function validatePremarketAiDraft(value: unknown): PremarketAiValidationResult {
  if (!isRecord(value) || !hasExactKeys(value, ROOT_KEYS)) return { ok: false };
  if (!isRecord(value.market_regime) || !hasExactKeys(value.market_regime, REGIME_KEYS)) return { ok: false };
  const regimeLabel = value.market_regime.label;
  const regimeConfidence = score(value.market_regime.confidence_score);
  const regimeRationale = cleanText(value.market_regime.rationale);
  const executiveSummary = cleanText(value.executive_summary);
  if (typeof regimeLabel !== "string" || !REGIMES.has(regimeLabel) || regimeConfidence === null || !regimeRationale || !executiveSummary) return { ok: false };
  if (!Array.isArray(value.focus_themes) || !Array.isArray(value.market_risks) || !Array.isArray(value.focus_stocks) || value.focus_stocks.length > 10) return { ok: false };

  const focusThemes: PremarketAiDraft["focus_themes"] = [];
  for (const rawTheme of value.focus_themes) {
    if (!isRecord(rawTheme) || !hasExactKeys(rawTheme, THEME_KEYS)) return { ok: false };
    const theme = cleanText(rawTheme.theme);
    const whyItMatters = cleanText(rawTheme.why_it_matters);
    const relatedTickers = cleanTextArray(rawTheme.related_tickers);
    const importance = score(rawTheme.importance_score);
    if (!theme || !whyItMatters || !relatedTickers || importance === null) return { ok: false };
    focusThemes.push({ theme, why_it_matters: whyItMatters, related_tickers: normalizeTickerValues(relatedTickers), importance_score: importance });
  }

  const marketRisks: PremarketAiDraft["market_risks"] = [];
  for (const rawRisk of value.market_risks) {
    if (!isRecord(rawRisk) || !hasExactKeys(rawRisk, RISK_KEYS)) return { ok: false };
    const risk = cleanText(rawRisk.risk);
    const evidence = cleanText(rawRisk.evidence);
    const affectedTickers = cleanTextArray(rawRisk.affected_tickers);
    if (!risk || !evidence || !affectedTickers) return { ok: false };
    marketRisks.push({ risk, evidence, affected_tickers: normalizeTickerValues(affectedTickers) });
  }

  const focusStocks: PremarketAiDraft["focus_stocks"] = [];
  for (const rawStock of value.focus_stocks) {
    if (!isRecord(rawStock) || !hasExactKeys(rawStock, STOCK_KEYS)) return { ok: false };
    const ticker = normalizeTickerValues(typeof rawStock.ticker === "string" ? [rawStock.ticker] : [])[0];
    const priority = score(rawStock.priority_score);
    const confidence = score(rawStock.confidence_score);
    const sourceTypes = cleanTextArray(rawStock.source_types);
    const textValues = {
      catalyst: cleanText(rawStock.catalyst),
      what_changed: cleanText(rawStock.what_changed),
      bullish_case: cleanText(rawStock.bullish_case),
      bearish_case: cleanText(rawStock.bearish_case),
      confirmation_trigger: cleanText(rawStock.confirmation_trigger),
      invalidation: cleanText(rawStock.invalidation),
      do_not_trade_condition: cleanText(rawStock.do_not_trade_condition),
      evidence_summary: cleanText(rawStock.evidence_summary),
    };
    if (
      !ticker ||
      typeof rawStock.classification !== "string" || !CLASSIFICATIONS.has(rawStock.classification) ||
      typeof rawStock.directional_bias !== "string" || !DIRECTIONS.has(rawStock.directional_bias) ||
      priority === null || confidence === null || !sourceTypes ||
      !sourceTypes.every((item): item is PremarketAiSourceType => SOURCE_TYPES.has(item as PremarketAiSourceType)) ||
      Object.values(textValues).some((item) => item === null)
    ) return { ok: false };
    focusStocks.push({
      ticker,
      classification: rawStock.classification as PremarketAiDraft["focus_stocks"][number]["classification"],
      directional_bias: rawStock.directional_bias as PremarketAiDraft["focus_stocks"][number]["directional_bias"],
      priority_score: priority,
      catalyst: textValues.catalyst!,
      what_changed: textValues.what_changed!,
      bullish_case: textValues.bullish_case!,
      bearish_case: textValues.bearish_case!,
      confirmation_trigger: textValues.confirmation_trigger!,
      invalidation: textValues.invalidation!,
      do_not_trade_condition: textValues.do_not_trade_condition!,
      evidence_summary: textValues.evidence_summary!,
      source_types: [...new Set(sourceTypes)] as PremarketAiSourceType[],
      confidence_score: confidence,
    });
  }

  const unresolvedQuestions = cleanTextArray(value.unresolved_questions);
  const crossChecks = cleanTextArray(value.cross_checks);
  if (!unresolvedQuestions || !crossChecks) return { ok: false };
  return {
    ok: true,
    value: {
      market_regime: { label: regimeLabel as PremarketAiDraft["market_regime"]["label"], confidence_score: regimeConfidence, rationale: regimeRationale },
      executive_summary: executiveSummary,
      focus_themes: focusThemes,
      market_risks: marketRisks,
      focus_stocks: focusStocks,
      unresolved_questions: unresolvedQuestions,
      cross_checks: crossChecks,
    },
  };
}

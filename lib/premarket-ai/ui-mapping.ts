import type { PremarketAiDraft } from "@/types/premarket-ai";
import type {
  PremarketClassification,
  PremarketPlanItem,
  PremarketPlanItemInput,
  PremarketPlanOverviewInput,
} from "@/types/premarket-plan";

const classificationMap = {
  focus: "actionable",
  watch: "watch",
  background: "ignore",
} as const satisfies Record<PremarketAiDraft["focus_stocks"][number]["classification"], PremarketClassification>;

function singleCondition(value: string): string[] {
  const cleaned = value.trim();
  return cleaned ? [cleaned] : [];
}

export function mapPremarketAiOverviewToInput(draft: PremarketAiDraft): PremarketPlanOverviewInput {
  return {
    marketRegime: draft.market_regime.label,
    marketSummary: draft.executive_summary,
    focusThemes: draft.focus_themes.map(({ theme, why_it_matters }) => `${theme} — ${why_it_matters}`),
    keyRisks: draft.market_risks.map(({ risk, evidence }) => `${risk} — ${evidence}`),
  };
}

export function mapPremarketAiStockToInput(
  stock: PremarketAiDraft["focus_stocks"][number],
): PremarketPlanItemInput {
  return {
    classification: classificationMap[stock.classification],
    direction: stock.directional_bias,
    importanceScore: stock.priority_score,
    catalystSummary: stock.catalyst,
    whatChanged: stock.what_changed,
    bullCase: stock.bullish_case,
    bearCase: stock.bearish_case,
    triggerConditions: singleCondition(stock.confirmation_trigger),
    invalidationConditions: singleCondition(stock.invalidation),
    doNotTradeConditions: singleCondition(stock.do_not_trade_condition),
  };
}

export function hasPremarketOverviewContent(input: PremarketPlanOverviewInput): boolean {
  return Boolean(
    input.marketRegime.trim() ||
    input.marketSummary.trim() ||
    input.focusThemes.some((value) => value.trim()) ||
    input.keyRisks.some((value) => value.trim()),
  );
}

export function hasPremarketStockContent(item: PremarketPlanItem): boolean {
  return Boolean(
    item.classification !== "watch" ||
    item.direction !== "unclear" ||
    item.importanceScore > 0 ||
    item.catalystSummary.trim() ||
    item.whatChanged.trim() ||
    item.bullCase.trim() ||
    item.bearCase.trim() ||
    item.triggerConditions.some((value) => value.trim()) ||
    item.invalidationConditions.some((value) => value.trim()) ||
    item.doNotTradeConditions.some((value) => value.trim()),
  );
}

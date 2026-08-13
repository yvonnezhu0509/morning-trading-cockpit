import type { AiNewsInsights, AiNewsTopEvent } from "@/types/ai-news-analysis";
import type { NewsItem } from "@/types/news";
import type {
  PremarketClassification,
  PremarketDirection,
  PremarketPlan,
  PremarketPlanItem,
} from "@/types/premarket-plan";

export const TODAY_PLAN_FOCUS_LIMIT = 4;
export const TODAY_AI_INSIGHT_LIMIT = 3;
export const TODAY_RECENT_NEWS_LIMIT = 4;

export type TodayPlanFocusRow = {
  id: string;
  ticker: string;
  classification: PremarketClassification;
  direction: PremarketDirection;
  importanceScore: number;
  firstTrigger: string | null;
  firstInvalidation: string | null;
};

export type TodayPlanCounts = {
  total: number;
  actionable: number;
  eventRisk: number;
};

function comparePlanItems(
  left: PremarketPlanItem,
  right: PremarketPlanItem,
): number {
  return (
    right.importanceScore - left.importanceScore ||
    left.ticker.localeCompare(right.ticker, "en-US") ||
    left.id.localeCompare(right.id, "en-US")
  );
}

function toFocusRow(item: PremarketPlanItem): TodayPlanFocusRow {
  return {
    id: item.id,
    ticker: item.ticker,
    classification: item.classification,
    direction: item.direction,
    importanceScore: item.importanceScore,
    firstTrigger: item.triggerConditions.at(0) ?? null,
    firstInvalidation: item.invalidationConditions.at(0) ?? null,
  };
}

export function selectTodayPlanFocusRows(
  plan: Pick<PremarketPlan, "items">,
): TodayPlanFocusRow[] {
  const preferred = plan.items
    .filter(
      (item) =>
        item.classification === "actionable" ||
        item.classification === "event_risk",
    )
    .toSorted(comparePlanItems);
  const watch = plan.items
    .filter((item) => item.classification === "watch")
    .toSorted(comparePlanItems);

  return [...preferred, ...watch]
    .slice(0, TODAY_PLAN_FOCUS_LIMIT)
    .map(toFocusRow);
}

export function getTodayPlanCounts(
  plan: Pick<PremarketPlan, "items">,
): TodayPlanCounts {
  let actionable = 0;
  let eventRisk = 0;

  for (const item of plan.items) {
    if (item.classification === "actionable") actionable += 1;
    if (item.classification === "event_risk") eventRisk += 1;
  }

  return {
    total: plan.items.length,
    actionable,
    eventRisk,
  };
}

export function selectTodayAiInsightEvents(
  insights: AiNewsInsights,
  todayPacificDate: string,
): AiNewsTopEvent[] | null {
  if (insights.pacificDate !== todayPacificDate) return null;
  return insights.topEvents.slice(0, TODAY_AI_INSIGHT_LIMIT);
}

export function selectTodayRecentNews(
  items: readonly NewsItem[],
): NewsItem[] {
  return items
    .toSorted(
      (left, right) =>
        Date.parse(right.publishedAt) - Date.parse(left.publishedAt) ||
        left.id.localeCompare(right.id, "en-US"),
    )
    .slice(0, TODAY_RECENT_NEWS_LIMIT);
}

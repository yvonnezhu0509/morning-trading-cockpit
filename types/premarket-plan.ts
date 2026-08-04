export const PREMARKET_PLAN_STATUSES = ["draft", "generated", "frozen"] as const;
export const PREMARKET_CLASSIFICATIONS = ["actionable", "watch", "event_risk", "ignore"] as const;
export const PREMARKET_DIRECTIONS = ["bullish", "bearish", "mixed", "neutral", "unclear"] as const;

export type PremarketPlanStatus = (typeof PREMARKET_PLAN_STATUSES)[number];
export type PremarketClassification = (typeof PREMARKET_CLASSIFICATIONS)[number];
export type PremarketDirection = (typeof PREMARKET_DIRECTIONS)[number];

export type PremarketPlanItem = {
  id: string;
  planId: string;
  ticker: string;
  classification: PremarketClassification;
  direction: PremarketDirection;
  importanceScore: number;
  catalystSummary: string;
  whatChanged: string;
  bullCase: string;
  bearCase: string;
  triggerConditions: string[];
  invalidationConditions: string[];
  doNotTradeConditions: string[];
  aiConfidence: number | null;
  sourceCount: number;
  createdAt: string;
  updatedAt: string;
};

export type PremarketPlan = {
  id: string;
  planDate: string;
  status: PremarketPlanStatus;
  marketRegime: string;
  marketSummary: string;
  focusThemes: string[];
  keyRisks: string[];
  frozenAt: string | null;
  createdAt: string;
  updatedAt: string;
  items: PremarketPlanItem[];
};

export type PremarketPlanOverviewInput = Pick<
  PremarketPlan,
  "marketRegime" | "marketSummary" | "focusThemes" | "keyRisks"
>;

export type PremarketPlanItemInput = Pick<
  PremarketPlanItem,
  | "classification"
  | "direction"
  | "importanceScore"
  | "catalystSummary"
  | "whatChanged"
  | "bullCase"
  | "bearCase"
  | "triggerConditions"
  | "invalidationConditions"
  | "doNotTradeConditions"
>;

export type PremarketCompleteness = "not_reviewed" | "in_progress" | "complete";

export type PremarketSyncResult = {
  plan: PremarketPlan;
  addedCount: number;
};

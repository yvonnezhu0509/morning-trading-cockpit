import type {
  PremarketAiContext,
  PremarketAiExistingPlanItem,
  PremarketAiNewsContextItem,
  PremarketAiResearchContextItem,
} from "@/types/premarket-ai";

const VOLATILITY_PRIORITY = { high: 3, medium: 2, low: 1, unclear: 0 } as const;

function normalizedTickerSet(values: readonly string[]): Set<string> {
  return new Set(values.map((value) => value.trim().toUpperCase()).filter(Boolean));
}

export function comparePremarketAiNews(
  left: PremarketAiNewsContextItem,
  right: PremarketAiNewsContextItem,
): number {
  return (
    right.importanceScore - left.importanceScore ||
    VOLATILITY_PRIORITY[right.expectedVolatility] - VOLATILITY_PRIORITY[left.expectedVolatility] ||
    Date.parse(right.publishedAt) - Date.parse(left.publishedAt) ||
    left.newsItemId.localeCompare(right.newsItemId, "en-US")
  );
}

export function selectPremarketAiNewsItems(input: {
  items: readonly PremarketAiNewsContextItem[];
  activeTickers: readonly string[];
  limit: number;
  backgroundLimit: number;
}): PremarketAiNewsContextItem[] {
  const active = normalizedTickerSet(input.activeTickers);
  const sorted = [...input.items].sort(comparePremarketAiNews);
  const primary: PremarketAiNewsContextItem[] = [];
  const background: PremarketAiNewsContextItem[] = [];

  for (const item of sorted) {
    const hasDirectWatchlistTicker = item.affectedTickers.some((ticker) =>
      active.has(ticker.trim().toUpperCase()),
    );
    const isRelevantLowScoreDevelopment =
      item.importanceScore < 40 &&
      hasDirectWatchlistTicker &&
      (item.novelty === "new_development" || item.novelty === "follow_up");
    if (item.importanceScore >= 40 || isRelevantLowScoreDevelopment) primary.push(item);
    else background.push(item);
  }

  if (primary.length >= input.limit) return primary.slice(0, input.limit);
  const remaining = Math.min(input.limit - primary.length, input.backgroundLimit);
  return [...primary, ...background.slice(0, remaining)].sort(comparePremarketAiNews);
}

export function selectPremarketAiResearchItems(input: {
  items: readonly PremarketAiResearchContextItem[];
  activeTickers: readonly string[];
  limit: number;
}): PremarketAiResearchContextItem[] {
  const active = normalizedTickerSet(input.activeTickers);
  const relevance = (item: PremarketAiResearchContextItem) => {
    if (item.tickers.some((ticker) => active.has(ticker.trim().toUpperCase()))) return 2;
    if (item.tickers.length === 0) return 1;
    return 0;
  };
  return [...input.items]
    .sort(
      (left, right) =>
        relevance(right) - relevance(left) ||
        Date.parse(right.createdAt) - Date.parse(left.createdAt) ||
        left.id.localeCompare(right.id, "en-US"),
    )
    .slice(0, input.limit);
}

function hasText(value: string): boolean {
  return Boolean(value.trim());
}

function hasMeaningfulExistingPlanItem(item: PremarketAiExistingPlanItem): boolean {
  return (
    item.classification !== "watch" ||
    item.direction !== "unclear" ||
    item.importanceScore > 0 ||
    [item.catalystSummary, item.whatChanged, item.bullCase, item.bearCase].some(hasText) ||
    [...item.triggerConditions, ...item.invalidationConditions, ...item.doNotTradeConditions].some(hasText)
  );
}

export function hasMeaningfulExistingPlan(context: PremarketAiContext): boolean {
  const plan = context.existingPlan;
  if (!plan) return false;
  if (
    hasText(plan.marketRegime) ||
    hasText(plan.marketSummary) ||
    plan.focusThemes.some(hasText) ||
    plan.keyRisks.some(hasText)
  ) return true;
  return plan.items.some(hasMeaningfulExistingPlanItem);
}

export function getPremarketAiTickerEvidence(context: PremarketAiContext): string[] {
  const active = normalizedTickerSet(context.watchlist.map((item) => item.ticker));
  const evidence = new Set<string>();
  const add = (values: readonly string[]) => {
    for (const ticker of values) {
      const normalized = ticker.trim().toUpperCase();
      if (active.has(normalized)) evidence.add(normalized);
    }
  };
  for (const item of context.newsAnalyses) add(item.affectedTickers);
  for (const item of context.researchItems) add(item.tickers);
  for (const item of context.existingPlan?.items ?? []) {
    if (hasMeaningfulExistingPlanItem(item)) add([item.ticker]);
  }
  return [...evidence].sort((left, right) => left.localeCompare(right, "en-US"));
}

export function hasSufficientPremarketAiContext(context: PremarketAiContext): boolean {
  return (
    context.newsAnalyses.length > 0 ||
    context.researchItems.length > 0 ||
    hasMeaningfulExistingPlan(context)
  );
}

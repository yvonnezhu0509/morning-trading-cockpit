import type {
  PremarketCompleteness,
  PremarketPlanItem,
} from "@/types/premarket-plan";

export const PACIFIC_TIME_ZONE = "America/Los_Angeles";

export function getPacificPlanDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${values.year}-${values.month}-${values.day}`;
}

export function isValidPlanDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const [, year, month, day] = match;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.getUTCFullYear() === Number(year) &&
    parsed.getUTCMonth() + 1 === Number(month) &&
    parsed.getUTCDate() === Number(day)
  );
}

export function linesToValues(value: string): string[] {
  return [...new Set(value.split("\n").map((line) => line.trim()).filter(Boolean))];
}

export function valuesToLines(values: string[]): string {
  return values.join("\n");
}

export function getPremarketCompleteness(item: PremarketPlanItem): PremarketCompleteness {
  const hasNarrative = Boolean(item.catalystSummary.trim() || item.whatChanged.trim());
  const hasConditions = Boolean(
    item.triggerConditions.length ||
      item.invalidationConditions.length ||
      item.doNotTradeConditions.length,
  );
  const hasDirection = item.direction !== "unclear";
  const hasAdditionalWork = Boolean(
    item.importanceScore > 0 ||
      hasNarrative ||
      hasConditions ||
      item.bullCase.trim() ||
      item.bearCase.trim() ||
      hasDirection ||
      item.classification !== "watch",
  );

  if (!hasAdditionalWork) return "not_reviewed";

  const hasClassificationDecision = item.classification !== "watch" || hasAdditionalWork;
  return hasClassificationDecision && hasDirection && hasNarrative && hasConditions
    ? "complete"
    : "in_progress";
}

export function sortPremarketItems(items: PremarketPlanItem[]): PremarketPlanItem[] {
  return [...items].sort(
    (left, right) =>
      right.importanceScore - left.importanceScore || left.ticker.localeCompare(right.ticker),
  );
}

import type {
  ResearchDirection,
  ResearchItemDatabaseType,
  ResearchItemType,
  ResearchSector,
  ResearchStatus,
} from "@/types/research";
import type { TranslationKey } from "@/i18n/get-dictionary";

const RESEARCH_ITEM_TYPE_TO_DATABASE = {
  "user-observation": "user_observation",
  "user-hypothesis": "user_hypothesis",
  "reported-claim": "reported_claim",
  "question-for-ai": "question_for_ai",
} as const satisfies Record<ResearchItemType, ResearchItemDatabaseType>;

const DATABASE_TO_RESEARCH_ITEM_TYPE = {
  user_observation: "user-observation",
  user_hypothesis: "user-hypothesis",
  reported_claim: "reported-claim",
  question_for_ai: "question-for-ai",
} as const satisfies Record<ResearchItemDatabaseType, ResearchItemType>;

export const RESEARCH_TYPE_OPTIONS = [
  { value: "user-observation", labelKey: "research.type.user-observation" },
  { value: "user-hypothesis", labelKey: "research.type.user-hypothesis" },
  { value: "reported-claim", labelKey: "research.type.reported-claim" },
  { value: "question-for-ai", labelKey: "research.type.question-for-ai" },
] as const satisfies ReadonlyArray<{ value: ResearchItemType; labelKey: TranslationKey }>;

export const RESEARCH_SECTOR_OPTIONS = [
  { value: "semiconductors", labelKey: "research.sector.semiconductors" },
  { value: "memory-storage", labelKey: "research.sector.memory-storage" },
  { value: "semiconductor-equipment", labelKey: "research.sector.semiconductor-equipment" },
  { value: "enterprise-software", labelKey: "research.sector.enterprise-software" },
  { value: "cybersecurity", labelKey: "research.sector.cybersecurity" },
  { value: "megacap-technology", labelKey: "research.sector.megacap-technology" },
  { value: "consumer", labelKey: "research.sector.consumer" },
  { value: "fintech-payments", labelKey: "research.sector.fintech-payments" },
  { value: "healthcare", labelKey: "research.sector.healthcare" },
  { value: "macro-market", labelKey: "research.sector.macro-market" },
  { value: "other", labelKey: "research.sector.other" },
] as const satisfies ReadonlyArray<{ value: ResearchSector; labelKey: TranslationKey }>;

export const RESEARCH_DIRECTION_OPTIONS = [
  { value: "bullish", labelKey: "research.direction.bullish" },
  { value: "bearish", labelKey: "research.direction.bearish" },
  { value: "mixed", labelKey: "research.direction.mixed" },
  { value: "neutral", labelKey: "research.direction.neutral" },
  { value: "unclear", labelKey: "research.direction.unclear" },
] as const satisfies ReadonlyArray<{ value: ResearchDirection; labelKey: TranslationKey }>;

export const RESEARCH_STATUS_OPTIONS = [
  { value: "unreviewed", labelKey: "research.status.unreviewed" },
  { value: "reviewed", labelKey: "research.status.reviewed" },
] as const satisfies ReadonlyArray<{ value: ResearchStatus; labelKey: TranslationKey }>;

const researchItemTypes = new Set<ResearchItemType>(RESEARCH_TYPE_OPTIONS.map((option) => option.value));
const researchItemDatabaseTypes = new Set<ResearchItemDatabaseType>(
  Object.values(RESEARCH_ITEM_TYPE_TO_DATABASE),
);
const researchSectors = new Set<ResearchSector>(RESEARCH_SECTOR_OPTIONS.map((option) => option.value));
const researchDirections = new Set<ResearchDirection>(
  RESEARCH_DIRECTION_OPTIONS.map((option) => option.value),
);
const researchStatuses = new Set<ResearchStatus>(RESEARCH_STATUS_OPTIONS.map((option) => option.value));

export function isResearchItemType(value: unknown): value is ResearchItemType {
  return typeof value === "string" && researchItemTypes.has(value as ResearchItemType);
}

export function isResearchItemDatabaseType(
  value: unknown,
): value is ResearchItemDatabaseType {
  return (
    typeof value === "string" &&
    researchItemDatabaseTypes.has(value as ResearchItemDatabaseType)
  );
}

export function normalizeResearchItemType(
  value: unknown,
): ResearchItemType | undefined {
  if (isResearchItemType(value)) {
    return value;
  }

  if (isResearchItemDatabaseType(value)) {
    return DATABASE_TO_RESEARCH_ITEM_TYPE[value];
  }

  return undefined;
}

export function toDatabaseResearchItemType(
  value: unknown,
): ResearchItemDatabaseType | undefined {
  const itemType = normalizeResearchItemType(value);
  return itemType ? RESEARCH_ITEM_TYPE_TO_DATABASE[itemType] : undefined;
}

export function fromDatabaseResearchItemType(
  value: ResearchItemDatabaseType,
): ResearchItemType {
  return DATABASE_TO_RESEARCH_ITEM_TYPE[value];
}

export function isResearchSector(value: unknown): value is ResearchSector {
  return typeof value === "string" && researchSectors.has(value as ResearchSector);
}

export function isResearchDirection(value: unknown): value is ResearchDirection {
  return typeof value === "string" && researchDirections.has(value as ResearchDirection);
}

export function isResearchStatus(value: unknown): value is ResearchStatus {
  return typeof value === "string" && researchStatuses.has(value as ResearchStatus);
}

export function isResearchConfidence(value: unknown): value is 1 | 2 | 3 | 4 | 5 {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5;
}

export function normalizeTickerList(values: string[]): string[] {
  return Array.from(
    new Set(values.map((ticker) => ticker.trim().toUpperCase()).filter(Boolean)),
  );
}

export function normalizeTickers(value: string): string[] {
  return normalizeTickerList(value.split(/[,，]/));
}

export function getResearchTypeLabelKey(type: ResearchItemType): TranslationKey {
  return RESEARCH_TYPE_OPTIONS.find((option) => option.value === type)?.labelKey ?? "research.type.user-observation";
}

export function getResearchSectorLabelKey(sector: ResearchSector): TranslationKey {
  return RESEARCH_SECTOR_OPTIONS.find((option) => option.value === sector)?.labelKey ?? "research.sector.other";
}

export function getResearchDirectionLabelKey(direction: ResearchDirection): TranslationKey {
  return RESEARCH_DIRECTION_OPTIONS.find((option) => option.value === direction)?.labelKey ?? "research.direction.unclear";
}

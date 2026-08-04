import type {
  ResearchDirection,
  ResearchItemDatabaseType,
  ResearchItemType,
  ResearchSector,
  ResearchStatus,
} from "@/types/research";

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
  { value: "user-observation", label: "User Observation：个人观察" },
  { value: "user-hypothesis", label: "User Hypothesis：个人假设" },
  { value: "reported-claim", label: "Reported Claim：外部来源陈述" },
  { value: "question-for-ai", label: "Question for AI：希望 AI 核验的问题" },
] as const satisfies ReadonlyArray<{ value: ResearchItemType; label: string }>;

export const RESEARCH_SECTOR_OPTIONS = [
  { value: "semiconductors", label: "Semiconductors" },
  { value: "memory-storage", label: "Memory & Storage" },
  { value: "semiconductor-equipment", label: "Semiconductor Equipment" },
  { value: "enterprise-software", label: "Enterprise Software" },
  { value: "cybersecurity", label: "Cybersecurity" },
  { value: "megacap-technology", label: "Megacap Technology" },
  { value: "consumer", label: "Consumer" },
  { value: "fintech-payments", label: "Fintech & Payments" },
  { value: "healthcare", label: "Healthcare" },
  { value: "macro-market", label: "Macro / Market" },
  { value: "other", label: "Other" },
] as const satisfies ReadonlyArray<{ value: ResearchSector; label: string }>;

export const RESEARCH_DIRECTION_OPTIONS = [
  { value: "bullish", label: "Bullish" },
  { value: "bearish", label: "Bearish" },
  { value: "mixed", label: "Mixed" },
  { value: "neutral", label: "Neutral" },
  { value: "unclear", label: "Unclear" },
] as const satisfies ReadonlyArray<{ value: ResearchDirection; label: string }>;

export const RESEARCH_STATUS_OPTIONS = [
  { value: "unreviewed", label: "待核验" },
  { value: "reviewed", label: "已查看" },
] as const satisfies ReadonlyArray<{ value: ResearchStatus; label: string }>;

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

export function getResearchTypeLabel(type: ResearchItemType): string {
  return RESEARCH_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type;
}

export function getResearchSectorLabel(sector: ResearchSector): string {
  return RESEARCH_SECTOR_OPTIONS.find((option) => option.value === sector)?.label ?? sector;
}

export function getResearchDirectionLabel(direction: ResearchDirection): string {
  return RESEARCH_DIRECTION_OPTIONS.find((option) => option.value === direction)?.label ?? direction;
}

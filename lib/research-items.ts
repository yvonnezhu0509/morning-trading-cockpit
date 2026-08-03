import type {
  ResearchConfidence,
  ResearchDirection,
  ResearchItem,
  ResearchItemInput,
  ResearchItemType,
  ResearchSector,
  ResearchStatus,
} from "@/types/research";

export const RESEARCH_ITEMS_STORAGE_KEY = "morning-trading-cockpit-research-items";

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
const researchSectors = new Set<ResearchSector>(RESEARCH_SECTOR_OPTIONS.map((option) => option.value));
const researchDirections = new Set<ResearchDirection>(
  RESEARCH_DIRECTION_OPTIONS.map((option) => option.value),
);
const researchStatuses = new Set<ResearchStatus>(RESEARCH_STATUS_OPTIONS.map((option) => option.value));
const confidenceValues = new Set<ResearchConfidence>([1, 2, 3, 4, 5]);
const listeners = new Set<() => void>();

function isResearchItem(value: unknown): value is ResearchItem {
  if (!value || typeof value !== "object") {
    return false;
  }

  const item = value as Partial<ResearchItem>;

  return (
    typeof item.id === "string" &&
    typeof item.createdAt === "string" &&
    !Number.isNaN(Date.parse(item.createdAt)) &&
    typeof item.updatedAt === "string" &&
    !Number.isNaN(Date.parse(item.updatedAt)) &&
    typeof item.title === "string" &&
    typeof item.content === "string" &&
    typeof item.type === "string" &&
    researchItemTypes.has(item.type as ResearchItemType) &&
    Array.isArray(item.tickers) &&
    item.tickers.every((ticker) => typeof ticker === "string") &&
    typeof item.sector === "string" &&
    researchSectors.has(item.sector as ResearchSector) &&
    typeof item.direction === "string" &&
    researchDirections.has(item.direction as ResearchDirection) &&
    typeof item.confidence === "number" &&
    confidenceValues.has(item.confidence as ResearchConfidence) &&
    typeof item.sourceName === "string" &&
    typeof item.sourceUrl === "string" &&
    typeof item.aiVerification === "string" &&
    typeof item.status === "string" &&
    researchStatuses.has(item.status as ResearchStatus)
  );
}

export function normalizeTickers(value: string): string[] {
  return Array.from(
    new Set(
      value
        .split(/[,，]/)
        .map((ticker) => ticker.trim().toUpperCase())
        .filter(Boolean),
    ),
  );
}

export function createResearchItem(input: ResearchItemInput): ResearchItem {
  const now = new Date().toISOString();
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `research-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  return {
    ...input,
    id,
    createdAt: now,
    updatedAt: now,
    status: "unreviewed",
  };
}

export function parseResearchItemsSnapshot(snapshot: string): ResearchItem[] {
  if (!snapshot) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(snapshot);

    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter(isResearchItem)
      .toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  } catch {
    return [];
  }
}

export function getResearchItemsSnapshot(): string {
  if (typeof window === "undefined") {
    return "";
  }

  try {
    return window.localStorage.getItem(RESEARCH_ITEMS_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function getServerResearchItemsSnapshot(): string {
  return "";
}

export function subscribeToResearchItems(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === RESEARCH_ITEMS_STORAGE_KEY) {
      onStoreChange();
    }
  };

  listeners.add(onStoreChange);
  window.addEventListener("storage", handleStorage);

  return () => {
    listeners.delete(onStoreChange);
    window.removeEventListener("storage", handleStorage);
  };
}

export function saveResearchItems(items: ResearchItem[]): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    window.localStorage.setItem(RESEARCH_ITEMS_STORAGE_KEY, JSON.stringify(items));
    listeners.forEach((listener) => listener());
    return true;
  } catch {
    return false;
  }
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

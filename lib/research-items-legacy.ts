import {
  isResearchConfidence,
  isResearchDirection,
  isResearchSector,
  isResearchStatus,
  normalizeTickerList,
  normalizeResearchItemType,
} from "@/lib/research-items";
import type { ResearchItem } from "@/types/research";

export const LEGACY_RESEARCH_ITEMS_STORAGE_KEY =
  "morning-trading-cockpit-research-items";

type LegacyReadResult =
  | { kind: "none" }
  | { kind: "error" }
  | {
      kind: "ready";
      items: ResearchItem[];
      skippedCount: number;
      snapshot: string;
    };

type LegacyResearchItem = {
  id?: unknown;
  title?: unknown;
  content?: unknown;
  type?: unknown;
  itemType?: unknown;
  tickers?: unknown;
  sector?: unknown;
  direction?: unknown;
  confidence?: unknown;
  sourceName?: unknown;
  sourceUrl?: unknown;
  aiVerification?: unknown;
  aiQuestion?: unknown;
  status?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
};

function isValidDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isSafeOptionalUrl(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }

  if (!value.trim()) {
    return true;
  }

  try {
    const url = new URL(value.trim());
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function parseLegacyItem(value: unknown): ResearchItem | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const legacy = value as LegacyResearchItem;
  const itemType = normalizeResearchItemType(legacy.itemType ?? legacy.type);
  const aiQuestion = legacy.aiQuestion ?? legacy.aiVerification;

  if (
    typeof legacy.id !== "string" ||
    typeof legacy.title !== "string" ||
    !legacy.title.trim() ||
    typeof legacy.content !== "string" ||
    !legacy.content.trim() ||
    !itemType ||
    !Array.isArray(legacy.tickers) ||
    !legacy.tickers.every((ticker) => typeof ticker === "string") ||
    !isResearchSector(legacy.sector) ||
    !isResearchDirection(legacy.direction) ||
    !isResearchConfidence(legacy.confidence) ||
    typeof legacy.sourceName !== "string" ||
    !isSafeOptionalUrl(legacy.sourceUrl) ||
    typeof aiQuestion !== "string" ||
    !isResearchStatus(legacy.status) ||
    !isValidDate(legacy.createdAt) ||
    !isValidDate(legacy.updatedAt)
  ) {
    return undefined;
  }

  return {
    id: legacy.id,
    title: legacy.title.trim(),
    content: legacy.content.trim(),
    itemType,
    tickers: normalizeTickerList(legacy.tickers),
    sector: legacy.sector,
    direction: legacy.direction,
    confidence: legacy.confidence,
    sourceName: legacy.sourceName.trim(),
    sourceUrl: legacy.sourceUrl.trim(),
    aiQuestion: aiQuestion.trim(),
    status: legacy.status,
    createdAt: new Date(legacy.createdAt).toISOString(),
    updatedAt: new Date(legacy.updatedAt).toISOString(),
  };
}

export function readLegacyResearchItems(): LegacyReadResult {
  if (typeof window === "undefined") {
    return { kind: "none" };
  }

  let snapshot: string | null;

  try {
    snapshot = window.localStorage.getItem(LEGACY_RESEARCH_ITEMS_STORAGE_KEY);
  } catch {
    return { kind: "error" };
  }

  if (snapshot === null) {
    return { kind: "none" };
  }

  try {
    const parsed: unknown = JSON.parse(snapshot);

    if (!Array.isArray(parsed)) {
      return { kind: "error" };
    }

    const items = parsed.flatMap((value) => {
      const item = parseLegacyItem(value);
      return item ? [item] : [];
    });

    return {
      kind: "ready",
      items,
      skippedCount: parsed.length - items.length,
      snapshot,
    };
  } catch {
    return { kind: "error" };
  }
}

export function clearLegacyResearchItems(expectedSnapshot: string): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    if (
      window.localStorage.getItem(LEGACY_RESEARCH_ITEMS_STORAGE_KEY) !== expectedSnapshot
    ) {
      return false;
    }

    window.localStorage.removeItem(LEGACY_RESEARCH_ITEMS_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

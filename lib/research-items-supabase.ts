import {
  fromDatabaseResearchItemType,
  isResearchConfidence,
  isResearchDirection,
  isResearchItemDatabaseType,
  isResearchSector,
  isResearchStatus,
  normalizeTickerList,
  toDatabaseResearchItemType,
} from "@/lib/research-items";
import { createClient } from "@/lib/supabase/client";
import { isQueryNetworkError, type AppErrorCode } from "@/lib/app-errors";
import type {
  ResearchConfidence,
  ResearchDirection,
  ResearchItem,
  ResearchItemDatabaseType,
  ResearchItemInput,
  ResearchSector,
  ResearchStatus,
} from "@/types/research";

const RESEARCH_ITEM_COLUMNS =
  "id,user_id,title,content,item_type,tickers,sector,direction,confidence,source_name,source_url,ai_question,status,created_at,updated_at";

type ResearchItemRow = {
  id: string;
  user_id: string;
  title: string;
  content: string;
  item_type: ResearchItemDatabaseType;
  tickers: string[] | null;
  sector: ResearchSector;
  direction: ResearchDirection;
  confidence: ResearchConfidence;
  source_name: string | null;
  source_url: string | null;
  ai_question: string | null;
  status: ResearchStatus;
  created_at: string;
  updated_at: string;
};

type ResearchItemInsertPayload = {
  user_id: string;
  title: string;
  content: string;
  item_type: ResearchItemDatabaseType;
  tickers: string[];
  sector: ResearchSector;
  direction: ResearchDirection;
  confidence: ResearchConfidence;
  source_name: string | null;
  source_url: string | null;
  ai_question: string | null;
  status?: ResearchStatus;
  created_at?: string;
  updated_at?: string;
};

export class ResearchItemsError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "ResearchItemsError";
  }
}

function isValidDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isResearchItemRow(value: unknown): value is ResearchItemRow {
  if (!value || typeof value !== "object") {
    return false;
  }

  const row = value as Partial<Record<keyof ResearchItemRow, unknown>>;

  return (
    typeof row.id === "string" &&
    typeof row.user_id === "string" &&
    typeof row.title === "string" &&
    typeof row.content === "string" &&
    isResearchItemDatabaseType(row.item_type) &&
    (row.tickers === null ||
      (Array.isArray(row.tickers) && row.tickers.every((ticker) => typeof ticker === "string"))) &&
    isResearchSector(row.sector) &&
    isResearchDirection(row.direction) &&
    isResearchConfidence(row.confidence) &&
    (row.source_name === null || typeof row.source_name === "string") &&
    (row.source_url === null || typeof row.source_url === "string") &&
    (row.ai_question === null || typeof row.ai_question === "string") &&
    isResearchStatus(row.status) &&
    isValidDate(row.created_at) &&
    isValidDate(row.updated_at)
  );
}

export function mapResearchItemRow(row: ResearchItemRow): ResearchItem {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    itemType: fromDatabaseResearchItemType(row.item_type),
    tickers: normalizeTickerList(row.tickers ?? []),
    sector: row.sector,
    direction: row.direction,
    confidence: row.confidence,
    sourceName: row.source_name ?? "",
    sourceUrl: row.source_url ?? "",
    aiQuestion: row.ai_question ?? "",
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapResearchItemInputToInsert(
  input: ResearchItemInput,
  userId: string,
): ResearchItemInsertPayload {
  const itemType = toDatabaseResearchItemType(input.itemType);

  if (!itemType) {
    throw new ResearchItemsError("INVALID_RESEARCH_TYPE");
  }

  return {
    user_id: userId,
    title: input.title.trim(),
    content: input.content.trim(),
    item_type: itemType,
    tickers: normalizeTickerList(input.tickers),
    sector: input.sector,
    direction: input.direction,
    confidence: input.confidence,
    source_name: normalizeOptionalText(input.sourceName),
    source_url: normalizeOptionalText(input.sourceUrl),
    ai_question: normalizeOptionalText(input.aiQuestion),
  };
}

function normalizeOptionalText(value: string): string | null {
  const normalized = value.trim();
  return normalized || null;
}

function mapRows(data: unknown, failureCode: AppErrorCode): ResearchItem[] {
  if (!Array.isArray(data) || !data.every(isResearchItemRow)) {
    throw new ResearchItemsError(failureCode);
  }

  return data.map(mapResearchItemRow);
}

function mapOneRow(data: unknown, failureCode: AppErrorCode): ResearchItem {
  if (!isResearchItemRow(data)) {
    throw new ResearchItemsError(failureCode);
  }

  return mapResearchItemRow(data);
}

async function getAuthenticatedUserId() {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    throw new ResearchItemsError("NETWORK_ERROR");
  }

  if (!data.user) {
    throw new ResearchItemsError("AUTH_REQUIRED");
  }

  return { supabase, userId: data.user.id };
}

export async function listResearchItems(): Promise<ResearchItem[]> {
  const { supabase, userId } = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from("research_items")
    .select(RESEARCH_ITEM_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new ResearchItemsError(isQueryNetworkError(error) ? "NETWORK_ERROR" : "LOAD_FAILED");
  }

  return mapRows(data, "LOAD_FAILED");
}

export async function createResearchItem(input: ResearchItemInput): Promise<ResearchItem> {
  const { supabase, userId } = await getAuthenticatedUserId();
  const payload = mapResearchItemInputToInsert(input, userId);
  const { data, error } = await supabase
    .from("research_items")
    .insert(payload)
    .select(RESEARCH_ITEM_COLUMNS)
    .single();

  if (error) {
    throw new ResearchItemsError(isQueryNetworkError(error) ? "NETWORK_ERROR" : "CREATE_FAILED");
  }

  return mapOneRow(data, "CREATE_FAILED");
}

export async function createMigratedResearchItems(
  items: ResearchItem[],
): Promise<ResearchItem[]> {
  if (items.length === 0) {
    return [];
  }

  const { supabase, userId } = await getAuthenticatedUserId();
  const payloads: ResearchItemInsertPayload[] = items.map((item) => ({
    ...mapResearchItemInputToInsert(item, userId),
    status: item.status,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  }));
  const { data, error } = await supabase
    .from("research_items")
    .insert(payloads)
    .select(RESEARCH_ITEM_COLUMNS);

  if (error) {
    throw new ResearchItemsError(isQueryNetworkError(error) ? "NETWORK_ERROR" : "MIGRATION_FAILED");
  }

  return mapRows(data, "MIGRATION_FAILED");
}

export async function updateResearchItemStatus(
  id: string,
  status: ResearchStatus,
): Promise<ResearchItem> {
  const { supabase, userId } = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from("research_items")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .select(RESEARCH_ITEM_COLUMNS)
    .maybeSingle();

  if (error) {
    throw new ResearchItemsError(isQueryNetworkError(error) ? "NETWORK_ERROR" : "UPDATE_FAILED");
  }

  if (!data) {
    throw new ResearchItemsError("UPDATE_FAILED");
  }

  return mapOneRow(data, "UPDATE_FAILED");
}

export async function deleteResearchItem(id: string): Promise<void> {
  const { supabase, userId } = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from("research_items")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) {
    throw new ResearchItemsError(isQueryNetworkError(error) ? "NETWORK_ERROR" : "DELETE_FAILED");
  }

  if (!data || data.length === 0) {
    throw new ResearchItemsError("DELETE_FAILED");
  }
}

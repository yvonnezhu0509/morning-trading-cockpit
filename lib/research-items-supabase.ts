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
  constructor(message: string) {
    super(message);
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
    throw new ResearchItemsError("信息类型无效，未保存该条研究记录。");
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

function mapRows(data: unknown, failureMessage: string): ResearchItem[] {
  if (!Array.isArray(data) || !data.every(isResearchItemRow)) {
    throw new ResearchItemsError(failureMessage);
  }

  return data.map(mapResearchItemRow);
}

function mapOneRow(data: unknown, failureMessage: string): ResearchItem {
  if (!isResearchItemRow(data)) {
    throw new ResearchItemsError(failureMessage);
  }

  return mapResearchItemRow(data);
}

async function getAuthenticatedUserId() {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    throw new ResearchItemsError("无法确认登录状态，请检查网络后重试。");
  }

  if (!data.user) {
    throw new ResearchItemsError("登录状态已失效，请重新登录。");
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
    throw new ResearchItemsError("无法加载研究记录，请稍后重试。");
  }

  return mapRows(data, "研究记录格式异常，请稍后重试。");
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
    throw new ResearchItemsError("保存失败，请检查网络后重试。");
  }

  return mapOneRow(data, "保存成功，但返回的记录格式异常。请重新加载页面。");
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
    throw new ResearchItemsError("本机研究记录迁移失败，请稍后重试。");
  }

  return mapRows(data, "迁移成功，但返回的记录格式异常。请重新加载页面。");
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
    throw new ResearchItemsError("状态更新失败，请检查网络后重试。");
  }

  if (!data) {
    throw new ResearchItemsError("没有找到这条记录，或你无权更新它。");
  }

  return mapOneRow(data, "状态已更新，但返回的记录格式异常。请重新加载页面。");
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
    throw new ResearchItemsError("删除失败，请检查网络后重试。");
  }

  if (!data || data.length === 0) {
    throw new ResearchItemsError("没有找到这条记录，或你无权删除它。");
  }
}

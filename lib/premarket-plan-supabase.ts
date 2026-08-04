import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { isQueryNetworkError, type AppErrorCode } from "@/lib/app-errors";
import { isValidPlanDate, sortPremarketItems } from "@/lib/premarket-plan";
import {
  PREMARKET_CLASSIFICATIONS,
  PREMARKET_DIRECTIONS,
  PREMARKET_PLAN_STATUSES,
  type PremarketClassification,
  type PremarketDirection,
  type PremarketPlan,
  type PremarketPlanItem,
  type PremarketPlanItemInput,
  type PremarketPlanOverviewInput,
  type PremarketPlanStatus,
  type PremarketSyncResult,
} from "@/types/premarket-plan";

const PLAN_COLUMNS =
  "id,user_id,plan_date,status,market_regime,market_summary,focus_themes,key_risks,frozen_at,created_at,updated_at";
const ITEM_COLUMNS =
  "id,plan_id,ticker,classification,direction,importance_score,catalyst_summary,what_changed,bull_case,bear_case,trigger_conditions,invalidation_conditions,do_not_trade_conditions,ai_confidence,source_count,created_at,updated_at";

type QueryError = { code?: unknown; message?: unknown; details?: unknown; hint?: unknown };

type PlanRow = {
  id: string;
  user_id: string;
  plan_date: string;
  status: PremarketPlanStatus;
  market_regime: string | null;
  market_summary: string | null;
  focus_themes: string[] | null;
  key_risks: string[] | null;
  frozen_at: string | null;
  created_at: string;
  updated_at: string;
};

type ItemRow = {
  id: string;
  plan_id: string;
  ticker: string;
  classification: PremarketClassification;
  direction: PremarketDirection;
  importance_score: number;
  catalyst_summary: string | null;
  what_changed: string | null;
  bull_case: string | null;
  bear_case: string | null;
  trigger_conditions: string[] | null;
  invalidation_conditions: string[] | null;
  do_not_trade_conditions: string[] | null;
  ai_confidence: number | null;
  source_count: number | null;
  created_at: string;
  updated_at: string;
};

const statuses = new Set<string>(PREMARKET_PLAN_STATUSES);
const classifications = new Set<string>(PREMARKET_CLASSIFICATIONS);
const directions = new Set<string>(PREMARKET_DIRECTIONS);

export class PremarketPlanError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "PremarketPlanError";
  }
}

function isDateTime(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isPlanRow(value: unknown): value is PlanRow {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.user_id === "string" &&
    typeof row.plan_date === "string" &&
    isValidPlanDate(row.plan_date) &&
    typeof row.status === "string" &&
    statuses.has(row.status) &&
    (row.market_regime === null || typeof row.market_regime === "string") &&
    (row.market_summary === null || typeof row.market_summary === "string") &&
    (row.focus_themes === null || isStringArray(row.focus_themes)) &&
    (row.key_risks === null || isStringArray(row.key_risks)) &&
    (row.frozen_at === null || isDateTime(row.frozen_at)) &&
    isDateTime(row.created_at) &&
    isDateTime(row.updated_at)
  );
}

function isItemRow(value: unknown): value is ItemRow {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.plan_id === "string" &&
    typeof row.ticker === "string" &&
    typeof row.classification === "string" &&
    classifications.has(row.classification) &&
    typeof row.direction === "string" &&
    directions.has(row.direction) &&
    typeof row.importance_score === "number" &&
    Number.isFinite(row.importance_score) &&
    (row.catalyst_summary === null || typeof row.catalyst_summary === "string") &&
    (row.what_changed === null || typeof row.what_changed === "string") &&
    (row.bull_case === null || typeof row.bull_case === "string") &&
    (row.bear_case === null || typeof row.bear_case === "string") &&
    (row.trigger_conditions === null || isStringArray(row.trigger_conditions)) &&
    (row.invalidation_conditions === null || isStringArray(row.invalidation_conditions)) &&
    (row.do_not_trade_conditions === null || isStringArray(row.do_not_trade_conditions)) &&
    (row.ai_confidence === null || typeof row.ai_confidence === "number") &&
    (row.source_count === null || typeof row.source_count === "number") &&
    isDateTime(row.created_at) &&
    isDateTime(row.updated_at)
  );
}

function mapItem(row: ItemRow): PremarketPlanItem {
  return {
    id: row.id,
    planId: row.plan_id,
    ticker: row.ticker.trim().toUpperCase(),
    classification: row.classification,
    direction: row.direction,
    importanceScore: row.importance_score,
    catalystSummary: row.catalyst_summary ?? "",
    whatChanged: row.what_changed ?? "",
    bullCase: row.bull_case ?? "",
    bearCase: row.bear_case ?? "",
    triggerConditions: row.trigger_conditions ?? [],
    invalidationConditions: row.invalidation_conditions ?? [],
    doNotTradeConditions: row.do_not_trade_conditions ?? [],
    aiConfidence: row.ai_confidence,
    sourceCount: row.source_count ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapPlan(row: PlanRow, items: PremarketPlanItem[]): PremarketPlan {
  return {
    id: row.id,
    planDate: row.plan_date,
    status: row.status,
    marketRegime: row.market_regime ?? "",
    marketSummary: row.market_summary ?? "",
    focusThemes: row.focus_themes ?? [],
    keyRisks: row.key_risks ?? [],
    frozenAt: row.frozen_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: sortPremarketItems(items),
  };
}

function cleanText(value: string): string | null {
  return value.trim() || null;
}

function cleanValues(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

function throwQueryError(error: QueryError | null, fallback: AppErrorCode): never {
  if (String(error?.code ?? "").trim() === "42501") {
    throw new PremarketPlanError("AUTH_REQUIRED");
  }
  if (isQueryNetworkError(error)) {
    throw new PremarketPlanError("NETWORK_ERROR");
  }
  throw new PremarketPlanError(fallback);
}

async function authenticatedClient(): Promise<{ supabase: SupabaseClient; userId: string }> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) throwQueryError(error, "AUTH_REQUIRED");
  if (!data.user) throw new PremarketPlanError("AUTH_REQUIRED");
  return { supabase, userId: data.user.id };
}

function validateDate(planDate: string) {
  if (!isValidPlanDate(planDate)) throw new PremarketPlanError("INVALID_PLAN_DATE");
}

async function fetchPlan(
  supabase: SupabaseClient,
  userId: string,
  planDate: string,
): Promise<PremarketPlan | null> {
  const { data: planData, error: planError } = await supabase
    .from("premarket_plans")
    .select(PLAN_COLUMNS)
    .eq("user_id", userId)
    .eq("plan_date", planDate)
    .maybeSingle();
  if (planError) throwQueryError(planError, "LOAD_FAILED");
  if (planData === null) return null;
  if (!isPlanRow(planData)) throw new PremarketPlanError("LOAD_FAILED");

  const { data: itemData, error: itemError } = await supabase
    .from("premarket_plan_items")
    .select(ITEM_COLUMNS)
    .eq("plan_id", planData.id)
    .order("importance_score", { ascending: false })
    .order("ticker", { ascending: true });
  if (itemError) throwQueryError(itemError, "LOAD_FAILED");
  if (!Array.isArray(itemData) || !itemData.every(isItemRow)) {
    throw new PremarketPlanError("LOAD_FAILED");
  }
  return mapPlan(planData, itemData.map(mapItem));
}

export async function getPremarketPlan(planDate: string): Promise<PremarketPlan | null> {
  validateDate(planDate);
  const { supabase, userId } = await authenticatedClient();
  return fetchPlan(supabase, userId, planDate);
}

export async function ensurePremarketPlanFromWatchlist(
  planDate: string,
): Promise<PremarketPlan> {
  validateDate(planDate);
  const { supabase, userId } = await authenticatedClient();
  const { error } = await supabase.rpc("ensure_premarket_plan_from_watchlist", {
    p_plan_date: planDate,
  });
  if (error) throwQueryError(error, "CREATE_FAILED");
  const plan = await fetchPlan(supabase, userId, planDate);
  if (!plan) throw new PremarketPlanError("PLAN_NOT_FOUND");
  return plan;
}

export async function syncPremarketPlanWithWatchlist(
  planDate: string,
): Promise<PremarketSyncResult> {
  validateDate(planDate);
  const { supabase, userId } = await authenticatedClient();
  const before = await fetchPlan(supabase, userId, planDate);
  if (!before) throw new PremarketPlanError("PLAN_NOT_FOUND");
  if (before.status === "frozen") throw new PremarketPlanError("PLAN_FROZEN");

  const existingTickers = new Set(before.items.map((item) => item.ticker));
  const { error } = await supabase.rpc("ensure_premarket_plan_from_watchlist", {
    p_plan_date: planDate,
  });
  if (error) throwQueryError(error, "UPDATE_FAILED");
  const plan = await fetchPlan(supabase, userId, planDate);
  if (!plan) throw new PremarketPlanError("PLAN_NOT_FOUND");
  return {
    plan,
    addedCount: plan.items.filter((item) => !existingTickers.has(item.ticker)).length,
  };
}

export async function updatePremarketPlanSummary(
  planId: string,
  input: PremarketPlanOverviewInput,
): Promise<PremarketPlan> {
  const { supabase, userId } = await authenticatedClient();
  const { data, error } = await supabase
    .from("premarket_plans")
    .update({
      market_regime: cleanText(input.marketRegime),
      market_summary: cleanText(input.marketSummary),
      focus_themes: cleanValues(input.focusThemes),
      key_risks: cleanValues(input.keyRisks),
      updated_at: new Date().toISOString(),
    })
    .eq("id", planId)
    .eq("user_id", userId)
    .neq("status", "frozen")
    .select(PLAN_COLUMNS)
    .maybeSingle();
  if (error) throwQueryError(error, "UPDATE_FAILED");
  if (!data) throw new PremarketPlanError("PLAN_FROZEN");
  if (!isPlanRow(data)) throw new PremarketPlanError("UPDATE_FAILED");
  return mapPlan(data, []);
}

async function ensureMutableItem(
  supabase: SupabaseClient,
  userId: string,
  itemId: string,
): Promise<void> {
  const { data: item, error: itemError } = await supabase
    .from("premarket_plan_items")
    .select("plan_id")
    .eq("id", itemId)
    .maybeSingle();
  if (itemError) throwQueryError(itemError, "UPDATE_FAILED");
  if (!item || typeof item.plan_id !== "string") throw new PremarketPlanError("PLAN_NOT_FOUND");
  const { data: plan, error: planError } = await supabase
    .from("premarket_plans")
    .select("status")
    .eq("id", item.plan_id)
    .eq("user_id", userId)
    .maybeSingle();
  if (planError) throwQueryError(planError, "UPDATE_FAILED");
  if (!plan) throw new PremarketPlanError("PLAN_NOT_FOUND");
  if (plan.status === "frozen") throw new PremarketPlanError("PLAN_FROZEN");
}

export async function updatePremarketPlanItem(
  itemId: string,
  input: PremarketPlanItemInput,
): Promise<PremarketPlanItem> {
  if (!classifications.has(input.classification) || !directions.has(input.direction)) {
    throw new PremarketPlanError("UPDATE_FAILED");
  }
  if (!Number.isFinite(input.importanceScore) || input.importanceScore < 0 || input.importanceScore > 100) {
    throw new PremarketPlanError("UPDATE_FAILED");
  }

  const { supabase, userId } = await authenticatedClient();
  await ensureMutableItem(supabase, userId, itemId);
  const { data, error } = await supabase
    .from("premarket_plan_items")
    .update({
      classification: input.classification,
      direction: input.direction,
      importance_score: Math.round(input.importanceScore),
      catalyst_summary: cleanText(input.catalystSummary),
      what_changed: cleanText(input.whatChanged),
      bull_case: cleanText(input.bullCase),
      bear_case: cleanText(input.bearCase),
      trigger_conditions: cleanValues(input.triggerConditions),
      invalidation_conditions: cleanValues(input.invalidationConditions),
      do_not_trade_conditions: cleanValues(input.doNotTradeConditions),
      updated_at: new Date().toISOString(),
    })
    .eq("id", itemId)
    .select(ITEM_COLUMNS)
    .maybeSingle();
  if (error) throwQueryError(error, "UPDATE_FAILED");
  if (!data) throw new PremarketPlanError("UPDATE_FAILED");
  if (!isItemRow(data)) throw new PremarketPlanError("UPDATE_FAILED");
  return mapItem(data);
}

export async function setPremarketPlanStatus(
  planId: string,
  status: "draft" | "frozen",
): Promise<PremarketPlan> {
  const { supabase, userId } = await authenticatedClient();
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("premarket_plans")
    .update({ status, frozen_at: status === "frozen" ? now : null, updated_at: now })
    .eq("id", planId)
    .eq("user_id", userId)
    .select(PLAN_COLUMNS)
    .maybeSingle();
  if (error) throwQueryError(error, "UPDATE_FAILED");
  if (!data) throw new PremarketPlanError("PLAN_NOT_FOUND");
  if (!isPlanRow(data)) throw new PremarketPlanError("UPDATE_FAILED");
  return mapPlan(data, []);
}

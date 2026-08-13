import {
  isPlaybookDirection,
  normalizePlaybookCategory,
  normalizePlaybookInput,
  normalizePlaybookName,
  normalizePlaybookNarrative,
  PLAYBOOK_CATEGORY_MAX_LENGTH,
  PLAYBOOK_DESCRIPTION_MAX_LENGTH,
  PLAYBOOK_NAME_MAX_LENGTH,
  PLAYBOOK_RULE_MAX_LENGTH,
  PlaybookValidationError,
} from "@/lib/playbook";
import {
  getQueryErrorText,
  isQueryNetworkError,
  type AppErrorCode,
} from "@/lib/app-errors";
import { createClient } from "@/lib/supabase/client";
import type {
  Playbook,
  PlaybookCreateInput,
  PlaybookDirection,
  PlaybookUpdateInput,
} from "@/types/playbook";

const PLAYBOOK_COLUMNS =
  "id,user_id,name,category,direction,active,description,market_conditions,entry_criteria,invalidation_conditions,management_rules,risk_rules,mistakes_to_avoid,created_at,updated_at";
const PLAYBOOK_USER_NAME_INDEX = "playbooks_user_normalized_name_unique_idx";
const PLAYBOOK_JOURNAL_FK = "trade_journal_entries_user_playbook_fkey";

export type PlaybookErrorCode =
  | AppErrorCode
  | "DUPLICATE_PLAYBOOK_NAME"
  | "INVALID_PLAYBOOK_INPUT";

type PlaybookRow = {
  id: string;
  user_id: string;
  name: string;
  category: string | null;
  direction: PlaybookDirection;
  active: boolean;
  description: string;
  market_conditions: string | null;
  entry_criteria: string[];
  invalidation_conditions: string[];
  management_rules: string[];
  risk_rules: string[];
  mistakes_to_avoid: string[];
  created_at: string;
  updated_at: string;
};

type PlaybookMutablePayload = {
  name: string;
  category: string | null;
  direction: PlaybookDirection;
  active: boolean;
  description: string;
  market_conditions: string | null;
  entry_criteria: string[];
  invalidation_conditions: string[];
  management_rules: string[];
  risk_rules: string[];
  mistakes_to_avoid: string[];
};

type PlaybookInsertPayload = PlaybookMutablePayload & {
  user_id: string;
};

type SupabaseQueryError = {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
};

export class PlaybookError extends Error {
  readonly code: PlaybookErrorCode;

  constructor(code: PlaybookErrorCode) {
    super(code);
    this.name = "PlaybookError";
    this.code = code;
  }
}

function isValidTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isNormalizedRuleList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (rule) =>
        typeof rule === "string" &&
        Boolean(rule) &&
        rule.trim() === rule &&
        rule.length <= PLAYBOOK_RULE_MAX_LENGTH,
    )
  );
}

function isNormalizedOptionalNarrative(value: unknown): value is string | null {
  return (
    value === null ||
    (typeof value === "string" && Boolean(value) && value.trim() === value)
  );
}

function isPlaybookRow(value: unknown): value is PlaybookRow {
  if (!value || typeof value !== "object") return false;

  const row = value as Partial<Record<keyof PlaybookRow, unknown>>;
  return (
    typeof row.id === "string" &&
    typeof row.user_id === "string" &&
    typeof row.name === "string" &&
    normalizePlaybookName(row.name) === row.name &&
    row.name.length > 0 &&
    row.name.length <= PLAYBOOK_NAME_MAX_LENGTH &&
    (row.category === null ||
      (typeof row.category === "string" &&
        normalizePlaybookCategory(row.category) === row.category &&
        row.category.length <= PLAYBOOK_CATEGORY_MAX_LENGTH)) &&
    isPlaybookDirection(row.direction) &&
    typeof row.active === "boolean" &&
    typeof row.description === "string" &&
    normalizePlaybookNarrative(row.description) === row.description &&
    row.description.length <= PLAYBOOK_DESCRIPTION_MAX_LENGTH &&
    isNormalizedOptionalNarrative(row.market_conditions) &&
    isNormalizedRuleList(row.entry_criteria) &&
    isNormalizedRuleList(row.invalidation_conditions) &&
    isNormalizedRuleList(row.management_rules) &&
    isNormalizedRuleList(row.risk_rules) &&
    isNormalizedRuleList(row.mistakes_to_avoid) &&
    isValidTimestamp(row.created_at) &&
    isValidTimestamp(row.updated_at)
  );
}

function mapPlaybookRow(row: PlaybookRow): Playbook {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    direction: row.direction,
    active: row.active,
    description: row.description,
    marketConditions: row.market_conditions,
    entryCriteria: row.entry_criteria,
    invalidationConditions: row.invalidation_conditions,
    managementRules: row.management_rules,
    riskRules: row.risk_rules,
    mistakesToAvoid: row.mistakes_to_avoid,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRows(data: unknown, failureCode: AppErrorCode): Playbook[] {
  if (!Array.isArray(data) || !data.every(isPlaybookRow)) {
    throw new PlaybookError(failureCode);
  }

  return data.map(mapPlaybookRow);
}

function mapOneRow(data: unknown, failureCode: AppErrorCode): Playbook {
  if (!isPlaybookRow(data)) {
    throw new PlaybookError(failureCode);
  }

  return mapPlaybookRow(data);
}

function mapInputToPayload(
  input: PlaybookCreateInput | PlaybookUpdateInput,
): PlaybookMutablePayload {
  try {
    const normalized = normalizePlaybookInput(input);
    return {
      name: normalized.name,
      category: normalized.category,
      direction: normalized.direction,
      active: normalized.active,
      description: normalized.description,
      market_conditions: normalized.marketConditions,
      entry_criteria: normalized.entryCriteria,
      invalidation_conditions: normalized.invalidationConditions,
      management_rules: normalized.managementRules,
      risk_rules: normalized.riskRules,
      mistakes_to_avoid: normalized.mistakesToAvoid,
    };
  } catch (error) {
    if (error instanceof PlaybookValidationError) {
      throw new PlaybookError("INVALID_PLAYBOOK_INPUT");
    }
    throw error;
  }
}

function isDuplicateNameError(error: SupabaseQueryError | null): boolean {
  const code = String(error?.code ?? "").trim();
  if (code !== "23505") return false;

  const context = getQueryErrorText(error);
  return (
    context.includes(PLAYBOOK_USER_NAME_INDEX) ||
    /lower\s*\(\s*btrim\s*\(\s*name\s*\)\s*\)/i.test(context)
  );
}

function isPlaybookInUseError(error: SupabaseQueryError | null): boolean {
  if (String(error?.code ?? "").trim() !== "23503") return false;
  return getQueryErrorText(error).includes(PLAYBOOK_JOURNAL_FK);
}

function throwDatabaseError(
  error: SupabaseQueryError | null,
  operationCode: AppErrorCode,
): never {
  if (isDuplicateNameError(error)) {
    throw new PlaybookError("DUPLICATE_PLAYBOOK_NAME");
  }
  if (isPlaybookInUseError(error)) {
    throw new PlaybookError("PLAYBOOK_IN_USE");
  }
  if (String(error?.code ?? "").trim() === "42501") {
    throw new PlaybookError("AUTH_REQUIRED");
  }
  if (isQueryNetworkError(error)) {
    throw new PlaybookError("NETWORK_ERROR");
  }

  throw new PlaybookError(operationCode);
}

async function getAuthenticatedClient() {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) throw new PlaybookError("NETWORK_ERROR");
  if (!data.user) throw new PlaybookError("AUTH_REQUIRED");

  return { supabase, userId: data.user.id };
}

export async function listPlaybooks(): Promise<Playbook[]> {
  const { supabase, userId } = await getAuthenticatedClient();
  const { data, error } = await supabase
    .from("playbooks")
    .select(PLAYBOOK_COLUMNS)
    .eq("user_id", userId)
    .order("active", { ascending: false })
    .order("updated_at", { ascending: false })
    .order("name", { ascending: true })
    .order("id", { ascending: true });

  if (error) throwDatabaseError(error, "LOAD_FAILED");
  return mapRows(data, "LOAD_FAILED");
}

export async function createPlaybook(input: PlaybookCreateInput): Promise<Playbook> {
  const { supabase, userId } = await getAuthenticatedClient();
  const payload: PlaybookInsertPayload = {
    ...mapInputToPayload(input),
    user_id: userId,
  };
  const { data, error } = await supabase
    .from("playbooks")
    .insert(payload)
    .select(PLAYBOOK_COLUMNS)
    .single();

  if (error) throwDatabaseError(error, "CREATE_FAILED");
  return mapOneRow(data, "CREATE_FAILED");
}

export async function updatePlaybook(
  id: string,
  input: PlaybookUpdateInput,
): Promise<Playbook> {
  const { supabase, userId } = await getAuthenticatedClient();
  const { data, error } = await supabase
    .from("playbooks")
    .update(mapInputToPayload(input))
    .eq("id", id)
    .eq("user_id", userId)
    .select(PLAYBOOK_COLUMNS)
    .maybeSingle();

  if (error) throwDatabaseError(error, "UPDATE_FAILED");
  if (!data) throw new PlaybookError("UPDATE_FAILED");
  return mapOneRow(data, "UPDATE_FAILED");
}

export async function deletePlaybook(id: string): Promise<void> {
  const { supabase, userId } = await getAuthenticatedClient();
  const { data, error } = await supabase
    .from("playbooks")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) throwDatabaseError(error, "DELETE_FAILED");
  if (!data || data.length === 0) throw new PlaybookError("DELETE_FAILED");
}

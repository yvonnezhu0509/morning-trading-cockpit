import {
  isTradeDirection,
  isValidTradeDate,
  isValidTradeTicker,
  normalizeTradeJournalInput,
  normalizeTradeTicker,
  TradeJournalValidationError,
} from "@/lib/trade-journal";
import { createClient } from "@/lib/supabase/client";
import { isQueryNetworkError, type AppErrorCode } from "@/lib/app-errors";
import {
  isValidPlaybookId,
  parseTradeJournalPlaybookSnapshot,
} from "@/lib/trade-journal-playbook";
import type {
  CreateTradeJournalEntryInput,
  TradeDirection,
  TradeJournalEntry,
  UpdateTradeJournalEntryInput,
} from "@/types/trade-journal";

const TRADE_JOURNAL_COLUMNS =
  "id,user_id,trade_date,ticker,direction,entry_price,quantity,exit_date,exit_price,playbook_id,playbook_snapshot,thesis,entry_reason,exit_reason,what_went_well,what_went_wrong,lesson,created_at,updated_at";

type TradeJournalRow = {
  id: string;
  user_id: string;
  trade_date: string;
  ticker: string;
  direction: TradeDirection;
  entry_price: number;
  quantity: number;
  exit_date: string | null;
  exit_price: number | null;
  playbook_id: string | null;
  playbook_snapshot: unknown;
  thesis: string | null;
  entry_reason: string | null;
  exit_reason: string | null;
  what_went_well: string | null;
  what_went_wrong: string | null;
  lesson: string | null;
  created_at: string;
  updated_at: string;
};

type TradeJournalMutablePayload = {
  trade_date: string;
  ticker: string;
  direction: TradeDirection;
  entry_price: number;
  quantity: number;
  exit_date: string | null;
  exit_price: number | null;
  playbook_id: string | null;
  thesis: string | null;
  entry_reason: string | null;
  exit_reason: string | null;
  what_went_well: string | null;
  what_went_wrong: string | null;
  lesson: string | null;
};

type TradeJournalInsertPayload = TradeJournalMutablePayload & {
  user_id: string;
};

type SupabaseQueryError = {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
};

export class TradeJournalError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode) {
    super(code);
    this.name = "TradeJournalError";
    this.code = code;
  }
}

function isNullableText(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isValidTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isTradeJournalRow(value: unknown): value is TradeJournalRow {
  if (!value || typeof value !== "object") {
    return false;
  }

  const row = value as Partial<Record<keyof TradeJournalRow, unknown>>;
  const hasExitDate = row.exit_date !== null;
  const hasExitPrice = row.exit_price !== null;
  const snapshot = parseTradeJournalPlaybookSnapshot(
    row.playbook_snapshot,
    typeof row.playbook_id === "string" || row.playbook_id === null
      ? row.playbook_id
      : undefined,
  );
  const hasPlaybookId = row.playbook_id !== null;

  return (
    typeof row.id === "string" &&
    typeof row.user_id === "string" &&
    isValidTradeDate(row.trade_date) &&
    typeof row.ticker === "string" &&
    isValidTradeTicker(row.ticker) &&
    normalizeTradeTicker(row.ticker) === row.ticker &&
    isTradeDirection(row.direction) &&
    isPositiveFiniteNumber(row.entry_price) &&
    isPositiveFiniteNumber(row.quantity) &&
    (row.exit_date === null || isValidTradeDate(row.exit_date)) &&
    (row.exit_price === null || isPositiveFiniteNumber(row.exit_price)) &&
    hasExitDate === hasExitPrice &&
    (row.exit_date === null || row.exit_date >= row.trade_date) &&
    (row.playbook_id === null || isValidPlaybookId(row.playbook_id)) &&
    hasPlaybookId === (snapshot !== null) &&
    (row.playbook_id === null || snapshot?.playbookId === row.playbook_id) &&
    isNullableText(row.thesis) &&
    isNullableText(row.entry_reason) &&
    isNullableText(row.exit_reason) &&
    isNullableText(row.what_went_well) &&
    isNullableText(row.what_went_wrong) &&
    isNullableText(row.lesson) &&
    isValidTimestamp(row.created_at) &&
    isValidTimestamp(row.updated_at)
  );
}

function mapTradeJournalRow(row: TradeJournalRow): TradeJournalEntry {
  const playbookSnapshot = parseTradeJournalPlaybookSnapshot(
    row.playbook_snapshot,
    row.playbook_id,
  );

  return {
    id: row.id,
    tradeDate: row.trade_date,
    ticker: normalizeTradeTicker(row.ticker),
    direction: row.direction,
    entryPrice: row.entry_price,
    quantity: row.quantity,
    exitDate: row.exit_date,
    exitPrice: row.exit_price,
    playbookId: row.playbook_id,
    playbookSnapshot,
    thesis: row.thesis,
    entryReason: row.entry_reason,
    exitReason: row.exit_reason,
    whatWentWell: row.what_went_well,
    whatWentWrong: row.what_went_wrong,
    lesson: row.lesson,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRows(data: unknown, failureCode: AppErrorCode): TradeJournalEntry[] {
  if (!Array.isArray(data) || !data.every(isTradeJournalRow)) {
    throw new TradeJournalError(failureCode);
  }

  return data.map(mapTradeJournalRow);
}

function mapOneRow(data: unknown, failureCode: AppErrorCode): TradeJournalEntry {
  if (!isTradeJournalRow(data)) {
    throw new TradeJournalError(failureCode);
  }

  return mapTradeJournalRow(data);
}

function mapInputToPayload(
  input: CreateTradeJournalEntryInput | UpdateTradeJournalEntryInput,
  failureCode: AppErrorCode,
): TradeJournalMutablePayload {
  try {
    const normalized = normalizeTradeJournalInput(input);
    return {
      trade_date: normalized.tradeDate,
      ticker: normalized.ticker,
      direction: normalized.direction,
      entry_price: normalized.entryPrice,
      quantity: normalized.quantity,
      exit_date: normalized.exitDate,
      exit_price: normalized.exitPrice,
      playbook_id: normalized.playbookId,
      thesis: normalized.thesis,
      entry_reason: normalized.entryReason,
      exit_reason: normalized.exitReason,
      what_went_well: normalized.whatWentWell,
      what_went_wrong: normalized.whatWentWrong,
      lesson: normalized.lesson,
    };
  } catch (error) {
    if (error instanceof TradeJournalValidationError && error.code === "INVALID_TICKER") {
      throw new TradeJournalError("INVALID_TICKER");
    }

    if (error instanceof TradeJournalValidationError) {
      throw new TradeJournalError(failureCode);
    }

    throw error;
  }
}

function throwDatabaseError(
  error: SupabaseQueryError | null,
  operationCode: AppErrorCode,
): never {
  const code = String(error?.code ?? "").trim();
  const message = String(error?.message ?? "").trim();

  if (code === "P0001" && message.includes("PLAYBOOK_LINK_INVALID")) {
    throw new TradeJournalError("INVALID_PLAYBOOK_LINK");
  }

  if (code === "42501") {
    throw new TradeJournalError("AUTH_REQUIRED");
  }

  if (isQueryNetworkError(error)) {
    throw new TradeJournalError("NETWORK_ERROR");
  }

  throw new TradeJournalError(operationCode);
}

async function getAuthenticatedClient() {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    throw new TradeJournalError("NETWORK_ERROR");
  }

  if (!data.user) {
    throw new TradeJournalError("AUTH_REQUIRED");
  }

  return { supabase, userId: data.user.id };
}

export async function listTradeJournalEntries(): Promise<TradeJournalEntry[]> {
  const { supabase, userId } = await getAuthenticatedClient();
  const { data, error } = await supabase
    .from("trade_journal_entries")
    .select(TRADE_JOURNAL_COLUMNS)
    .eq("user_id", userId)
    .order("trade_date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (error) {
    throwDatabaseError(error, "LOAD_FAILED");
  }

  return mapRows(data, "LOAD_FAILED");
}

export async function createTradeJournalEntry(
  input: CreateTradeJournalEntryInput,
): Promise<TradeJournalEntry> {
  const { supabase, userId } = await getAuthenticatedClient();
  const payload: TradeJournalInsertPayload = {
    ...mapInputToPayload(input, "CREATE_FAILED"),
    user_id: userId,
  };
  const { data, error } = await supabase
    .from("trade_journal_entries")
    .insert(payload)
    .select(TRADE_JOURNAL_COLUMNS)
    .single();

  if (error) {
    throwDatabaseError(error, "CREATE_FAILED");
  }

  return mapOneRow(data, "CREATE_FAILED");
}

export async function updateTradeJournalEntry(
  id: string,
  input: UpdateTradeJournalEntryInput,
): Promise<TradeJournalEntry> {
  const { supabase, userId } = await getAuthenticatedClient();
  const payload = mapInputToPayload(input, "UPDATE_FAILED");
  const { data, error } = await supabase
    .from("trade_journal_entries")
    .update(payload)
    .eq("id", id)
    .eq("user_id", userId)
    .select(TRADE_JOURNAL_COLUMNS)
    .maybeSingle();

  if (error) {
    throwDatabaseError(error, "UPDATE_FAILED");
  }

  if (!data) {
    throw new TradeJournalError("UPDATE_FAILED");
  }

  return mapOneRow(data, "UPDATE_FAILED");
}

export async function deleteTradeJournalEntry(id: string): Promise<void> {
  const { supabase, userId } = await getAuthenticatedClient();
  const { data, error } = await supabase
    .from("trade_journal_entries")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) {
    throwDatabaseError(error, "DELETE_FAILED");
  }

  if (!data || data.length === 0) {
    throw new TradeJournalError("DELETE_FAILED");
  }
}

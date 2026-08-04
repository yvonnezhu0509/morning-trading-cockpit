import { createClient } from "@/lib/supabase/client";
import {
  getQueryErrorText,
  isQueryNetworkError,
  type AppErrorCode,
} from "@/lib/app-errors";
import { isValidTicker, normalizeTicker, STARTER_WATCHLIST } from "@/lib/watchlist";
import {
  WATCHLIST_SECTORS,
  type StarterWatchlistResult,
  type WatchlistItem,
  type WatchlistItemInput,
  type WatchlistPriority,
  type WatchlistSector,
} from "@/types/watchlist";

const WATCHLIST_COLUMNS =
  "id,user_id,ticker,company_name,sector,theme,priority,active,notes,sort_order,created_at,updated_at";
const WATCHLIST_USER_TICKER_CONSTRAINT = "watchlist_items_user_ticker_unique";

const watchlistSectors = new Set<string>(WATCHLIST_SECTORS);
const watchlistPriorities = new Set<WatchlistPriority>(["A", "B", "C"]);

type WatchlistRow = {
  id: string;
  user_id: string;
  ticker: string;
  company_name: string;
  sector: WatchlistSector;
  theme: string | null;
  priority: WatchlistPriority;
  active: boolean;
  notes: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

type WatchlistInsertPayload = {
  user_id: string;
} & WatchlistMutablePayload;

type WatchlistMutablePayload = {
  ticker: string;
  company_name: string;
  sector: WatchlistSector;
  theme: string | null;
  priority: WatchlistPriority;
  active: boolean;
  notes: string | null;
  sort_order: number;
};

type SupabaseQueryError = {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
};

export class WatchlistError extends Error {
  constructor(readonly code: AppErrorCode) {
    super(code);
    this.name = "WatchlistError";
  }
}

function isValidDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isWatchlistPriority(value: unknown): value is WatchlistPriority {
  return typeof value === "string" && watchlistPriorities.has(value as WatchlistPriority);
}

function isWatchlistSector(value: unknown): value is WatchlistSector {
  return typeof value === "string" && watchlistSectors.has(value);
}

function isWatchlistRow(value: unknown): value is WatchlistRow {
  if (!value || typeof value !== "object") {
    return false;
  }

  const row = value as Partial<Record<keyof WatchlistRow, unknown>>;

  return (
    typeof row.id === "string" &&
    typeof row.user_id === "string" &&
    typeof row.ticker === "string" &&
    isValidTicker(row.ticker) &&
    typeof row.company_name === "string" &&
    isWatchlistSector(row.sector) &&
    (row.theme === null || typeof row.theme === "string") &&
    isWatchlistPriority(row.priority) &&
    typeof row.active === "boolean" &&
    (row.notes === null || typeof row.notes === "string") &&
    typeof row.sort_order === "number" &&
    Number.isInteger(row.sort_order) &&
    isValidDate(row.created_at) &&
    isValidDate(row.updated_at)
  );
}

function mapWatchlistRow(row: WatchlistRow): WatchlistItem {
  return {
    id: row.id,
    ticker: normalizeTicker(row.ticker),
    companyName: row.company_name,
    sector: row.sector,
    theme: row.theme ?? "",
    priority: row.priority,
    active: row.active,
    notes: row.notes ?? "",
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeOptionalText(value: string): string | null {
  const normalized = value.trim();
  return normalized || null;
}

function normalizeCompanyName(value: string | undefined): string {
  return value?.trim() ?? "";
}

function mapWatchlistInputToPayload(input: WatchlistItemInput): WatchlistMutablePayload {
  const ticker = normalizeTicker(input.ticker);

  if (!ticker || !isValidTicker(ticker)) {
    throw new WatchlistError("INVALID_TICKER");
  }

  if (!isWatchlistSector(input.sector) || !isWatchlistPriority(input.priority)) {
    throw new WatchlistError("INVALID_WATCHLIST_INPUT");
  }

  if (!Number.isInteger(input.sortOrder)) {
    throw new WatchlistError("INVALID_SORT_ORDER");
  }

  return {
    ticker,
    company_name: normalizeCompanyName(input.companyName),
    sector: input.sector,
    theme: normalizeOptionalText(input.theme),
    priority: input.priority,
    active: input.active,
    notes: normalizeOptionalText(input.notes),
    sort_order: input.sortOrder,
  };
}

function mapRows(data: unknown, errorCode: AppErrorCode): WatchlistItem[] {
  if (!Array.isArray(data) || !data.every(isWatchlistRow)) {
    throw new WatchlistError(errorCode);
  }

  return data.map(mapWatchlistRow);
}

function mapOneRow(data: unknown, errorCode: AppErrorCode): WatchlistItem {
  if (!isWatchlistRow(data)) {
    throw new WatchlistError(errorCode);
  }

  return mapWatchlistRow(data);
}

function isDuplicateTickerError(error: SupabaseQueryError | null): boolean {
  const code = typeof error?.code === "string" ? error.code.trim() : String(error?.code ?? "");
  const context = getQueryErrorText(error);

  return (
    code === "23505" &&
    (context.includes(WATCHLIST_USER_TICKER_CONSTRAINT) ||
      /\(user_id,\s*ticker\)/i.test(context))
  );
}

function throwDatabaseError(
  error: SupabaseQueryError | null,
  operationCode: AppErrorCode,
): never {
  if (isDuplicateTickerError(error)) {
    throw new WatchlistError("DUPLICATE_TICKER");
  }

  if (String(error?.code ?? "").trim() === "42501") {
    throw new WatchlistError("AUTH_REQUIRED");
  }

  if (isQueryNetworkError(error)) {
    throw new WatchlistError("NETWORK_ERROR");
  }

  throw new WatchlistError(operationCode);
}

async function getAuthenticatedClient() {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    throw new WatchlistError("NETWORK_ERROR");
  }

  if (!data.user) {
    throw new WatchlistError("AUTH_REQUIRED");
  }

  return { supabase, userId: data.user.id };
}

export async function listWatchlistItems(): Promise<WatchlistItem[]> {
  const { supabase, userId } = await getAuthenticatedClient();
  const { data, error } = await supabase
    .from("watchlist_items")
    .select(WATCHLIST_COLUMNS)
    .eq("user_id", userId)
    .order("active", { ascending: false })
    .order("priority", { ascending: true })
    .order("sort_order", { ascending: true })
    .order("ticker", { ascending: true });

  if (error) {
    throwDatabaseError(error, "LOAD_FAILED");
  }

  return mapRows(data, "LOAD_FAILED");
}

export async function createWatchlistItem(
  input: WatchlistItemInput,
): Promise<WatchlistItem> {
  const { supabase, userId } = await getAuthenticatedClient();
  const payload: WatchlistInsertPayload = {
    ...mapWatchlistInputToPayload(input),
    user_id: userId,
  };
  const { data, error } = await supabase
    .from("watchlist_items")
    .insert(payload)
    .select(WATCHLIST_COLUMNS)
    .single();

  if (error) {
    throwDatabaseError(error, "CREATE_FAILED");
  }

  return mapOneRow(data, "CREATE_FAILED");
}

export async function updateWatchlistItem(
  id: string,
  input: WatchlistItemInput,
): Promise<WatchlistItem> {
  const { supabase, userId } = await getAuthenticatedClient();
  const payload = {
    ...mapWatchlistInputToPayload(input),
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from("watchlist_items")
    .update(payload)
    .eq("id", id)
    .eq("user_id", userId)
    .select(WATCHLIST_COLUMNS)
    .maybeSingle();

  if (error) {
    throwDatabaseError(error, "UPDATE_FAILED");
  }

  if (!data) {
    throw new WatchlistError("UPDATE_FAILED");
  }

  return mapOneRow(data, "UPDATE_FAILED");
}

export async function setWatchlistItemActive(
  id: string,
  active: boolean,
): Promise<WatchlistItem> {
  const { supabase, userId } = await getAuthenticatedClient();
  const { data, error } = await supabase
    .from("watchlist_items")
    .update({ active, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId)
    .select(WATCHLIST_COLUMNS)
    .maybeSingle();

  if (error) {
    throwDatabaseError(error, "UPDATE_FAILED");
  }

  if (!data) {
    throw new WatchlistError("UPDATE_FAILED");
  }

  return mapOneRow(data, "UPDATE_FAILED");
}

export async function deleteWatchlistItem(id: string): Promise<void> {
  const { supabase, userId } = await getAuthenticatedClient();
  const { data, error } = await supabase
    .from("watchlist_items")
    .delete()
    .eq("id", id)
    .eq("user_id", userId)
    .select("id");

  if (error) {
    throwDatabaseError(error, "DELETE_FAILED");
  }

  if (!data || data.length === 0) {
    throw new WatchlistError("DELETE_FAILED");
  }
}

export async function createStarterWatchlist(): Promise<StarterWatchlistResult> {
  const { supabase, userId } = await getAuthenticatedClient();
  const payloads = STARTER_WATCHLIST.map(
    ([ticker, companyName, sector, theme, priority], index) =>
      ({
        ...mapWatchlistInputToPayload({
          ticker,
          companyName,
          sector,
          theme,
          priority,
          active: true,
          notes: "",
          sortOrder: index,
        }),
        user_id: userId,
      }) satisfies WatchlistInsertPayload,
  );
  const { data, error } = await supabase
    .from("watchlist_items")
    .upsert(payloads, {
      onConflict: "user_id,ticker",
      ignoreDuplicates: true,
    })
    .select(WATCHLIST_COLUMNS);

  if (error) {
    throwDatabaseError(error, "CREATE_FAILED");
  }

  const createdItems = mapRows(data, "CREATE_FAILED");

  return {
    createdItems,
    addedCount: createdItems.length,
    skippedCount: STARTER_WATCHLIST.length - createdItems.length,
  };
}

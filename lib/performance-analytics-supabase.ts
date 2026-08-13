import { isQueryNetworkError, type AppErrorCode } from "@/lib/app-errors";
import {
  collectPerformancePages,
} from "@/lib/performance-analytics";
import { createClient } from "@/lib/supabase/client";
import {
  isTradeDirection,
  isValidTradeDate,
  isValidTradeTicker,
  normalizeTradeTicker,
} from "@/lib/trade-journal";
import {
  isValidPlaybookId,
  parseTradeJournalPlaybookSnapshot,
} from "@/lib/trade-journal-playbook";
import type {
  PerformanceAnalyticsDataset,
  PerformanceTrade,
} from "@/types/performance-analytics";

export const PERFORMANCE_QUERY_PAGE_SIZE = 500;

const PERFORMANCE_COLUMNS =
  "id,trade_date,exit_date,ticker,direction,entry_price,exit_price,quantity,playbook_id,playbook_snapshot";

type PerformanceRow = {
  id: string;
  trade_date: string;
  exit_date: string;
  ticker: string;
  direction: PerformanceTrade["direction"];
  entry_price: number;
  exit_price: number;
  quantity: number;
  playbook_id: string | null;
  playbook_snapshot: unknown;
};

type QueryError = {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
};

export class PerformanceAnalyticsError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode) {
    super(code);
    this.name = "PerformanceAnalyticsError";
    this.code = code;
  }
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function mapRow(value: unknown): PerformanceTrade | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<Record<keyof PerformanceRow, unknown>>;
  const snapshot = parseTradeJournalPlaybookSnapshot(
    row.playbook_snapshot,
    typeof row.playbook_id === "string" || row.playbook_id === null
      ? row.playbook_id
      : undefined,
  );
  const hasPlaybook = row.playbook_id !== null;

  if (
    typeof row.id !== "string" ||
    !isValidTradeDate(row.trade_date) ||
    !isValidTradeDate(row.exit_date) ||
    row.exit_date < row.trade_date ||
    typeof row.ticker !== "string" ||
    !isValidTradeTicker(row.ticker) ||
    normalizeTradeTicker(row.ticker) !== row.ticker ||
    !isTradeDirection(row.direction) ||
    !isPositiveFiniteNumber(row.entry_price) ||
    !isPositiveFiniteNumber(row.exit_price) ||
    !isPositiveFiniteNumber(row.quantity) ||
    (row.playbook_id !== null && !isValidPlaybookId(row.playbook_id)) ||
    hasPlaybook !== (snapshot !== null)
  ) {
    return null;
  }

  return {
    id: row.id,
    tradeDate: row.trade_date,
    exitDate: row.exit_date,
    ticker: row.ticker,
    direction: row.direction,
    entryPrice: row.entry_price,
    exitPrice: row.exit_price,
    quantity: row.quantity,
    playbookId: row.playbook_id,
    playbookSnapshot: snapshot,
  };
}

function throwLoadError(error: QueryError | null): never {
  if (String(error?.code ?? "").trim() === "42501") {
    throw new PerformanceAnalyticsError("AUTH_REQUIRED");
  }
  if (isQueryNetworkError(error)) {
    throw new PerformanceAnalyticsError("NETWORK_ERROR");
  }
  throw new PerformanceAnalyticsError("LOAD_FAILED");
}

export async function listPerformanceAnalyticsData(): Promise<PerformanceAnalyticsDataset> {
  const supabase = createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw new PerformanceAnalyticsError("NETWORK_ERROR");
  if (!authData.user) throw new PerformanceAnalyticsError("AUTH_REQUIRED");

  const userId = authData.user.id;
  const { count, error: countError } = await supabase
    .from("trade_journal_entries")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (countError) throwLoadError(countError);
  if (count === null) throw new PerformanceAnalyticsError("LOAD_FAILED");

  const closedTrades = await collectPerformancePages(
    PERFORMANCE_QUERY_PAGE_SIZE,
    async (from, to) => {
      const { data, error } = await supabase
        .from("trade_journal_entries")
        .select(PERFORMANCE_COLUMNS)
        .eq("user_id", userId)
        .not("exit_date", "is", null)
        .not("exit_price", "is", null)
        .order("exit_date", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to);
      if (error) throwLoadError(error);
      if (!Array.isArray(data)) throw new PerformanceAnalyticsError("LOAD_FAILED");

      return data.map((row) => {
        const mapped = mapRow(row);
        if (!mapped) throw new PerformanceAnalyticsError("LOAD_FAILED");
        return mapped;
      });
    },
  );

  return { totalJournalTrades: count, closedTrades };
}

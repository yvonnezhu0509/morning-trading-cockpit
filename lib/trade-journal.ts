import type {
  NormalizedTradeJournalEntryInput,
  TradeDirection,
  TradeJournalEntryInput,
  TradeOutcome,
  TradePerformance,
  TradeStatus,
} from "@/types/trade-journal";
import { isValidTickerValue, normalizeTickerValue } from "./ticker.mjs";

export type TradeJournalValidationErrorCode =
  | "INVALID_TRADE_DATE"
  | "INVALID_TICKER"
  | "INVALID_DIRECTION"
  | "INVALID_ENTRY_PRICE"
  | "INVALID_QUANTITY"
  | "INCOMPLETE_EXIT"
  | "INVALID_EXIT_DATE"
  | "INVALID_EXIT_PRICE"
  | "EXIT_BEFORE_TRADE_DATE"
  | "INVALID_PLAYBOOK_ID";

const tradeDirections = new Set<string>(["long", "short"]);
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const PLAYBOOK_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class TradeJournalValidationError extends Error {
  readonly code: TradeJournalValidationErrorCode;

  constructor(code: TradeJournalValidationErrorCode) {
    super(code);
    this.name = "TradeJournalValidationError";
    this.code = code;
  }
}

export function normalizeTradeTicker(value: string): string {
  return normalizeTickerValue(value) as string;
}

export function isValidTradeTicker(value: string): boolean {
  return isValidTickerValue(value) as boolean;
}

export function isTradeDirection(value: unknown): value is TradeDirection {
  return typeof value === "string" && tradeDirections.has(value);
}

export function normalizeOptionalTradeText(
  value: string | null | undefined,
): string | null {
  const normalized = value?.trim() ?? "";
  return normalized || null;
}

function normalizePlaybookId(value: string | null | undefined): string | null {
  const normalized = value?.trim() ?? "";
  return normalized || null;
}

export function isValidTradeDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE_PATTERN.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function throwValidationError(code: TradeJournalValidationErrorCode): never {
  throw new TradeJournalValidationError(code);
}

export function validateTradeJournalInput(input: TradeJournalEntryInput): void {
  if (!isValidTradeDate(input.tradeDate)) {
    throwValidationError("INVALID_TRADE_DATE");
  }

  if (!isValidTradeTicker(input.ticker)) {
    throwValidationError("INVALID_TICKER");
  }

  if (!isTradeDirection(input.direction)) {
    throwValidationError("INVALID_DIRECTION");
  }

  if (!isPositiveFiniteNumber(input.entryPrice)) {
    throwValidationError("INVALID_ENTRY_PRICE");
  }

  if (!isPositiveFiniteNumber(input.quantity)) {
    throwValidationError("INVALID_QUANTITY");
  }

  const playbookId = normalizePlaybookId(input.playbookId);
  if (playbookId !== null && !PLAYBOOK_ID_PATTERN.test(playbookId)) {
    throwValidationError("INVALID_PLAYBOOK_ID");
  }

  const hasExitDate = input.exitDate !== null;
  const hasExitPrice = input.exitPrice !== null;
  if (hasExitDate !== hasExitPrice) {
    throwValidationError("INCOMPLETE_EXIT");
  }

  if (!hasExitDate || input.exitDate === null || input.exitPrice === null) {
    return;
  }

  if (!isValidTradeDate(input.exitDate)) {
    throwValidationError("INVALID_EXIT_DATE");
  }

  if (!isPositiveFiniteNumber(input.exitPrice)) {
    throwValidationError("INVALID_EXIT_PRICE");
  }

  if (input.exitDate < input.tradeDate) {
    throwValidationError("EXIT_BEFORE_TRADE_DATE");
  }
}

export function normalizeTradeJournalInput(
  input: TradeJournalEntryInput,
): NormalizedTradeJournalEntryInput {
  validateTradeJournalInput(input);

  return {
    tradeDate: input.tradeDate,
    ticker: normalizeTradeTicker(input.ticker),
    direction: input.direction,
    entryPrice: input.entryPrice,
    quantity: input.quantity,
    exitDate: input.exitDate,
    exitPrice: input.exitPrice,
    thesis: normalizeOptionalTradeText(input.thesis),
    entryReason: normalizeOptionalTradeText(input.entryReason),
    exitReason: normalizeOptionalTradeText(input.exitReason),
    whatWentWell: normalizeOptionalTradeText(input.whatWentWell),
    whatWentWrong: normalizeOptionalTradeText(input.whatWentWrong),
    lesson: normalizeOptionalTradeText(input.lesson),
    playbookId: normalizePlaybookId(input.playbookId),
  };
}

export function deriveTradeStatus(
  input: Pick<TradeJournalEntryInput, "exitDate" | "exitPrice">,
): TradeStatus {
  const hasExitDate = input.exitDate !== null;
  const hasExitPrice = input.exitPrice !== null;
  if (hasExitDate !== hasExitPrice) {
    throwValidationError("INCOMPLETE_EXIT");
  }

  return hasExitDate ? "closed" : "open";
}

export function classifyTradeOutcome(realizedPnl: number): TradeOutcome {
  if (realizedPnl > 0) return "win";
  if (realizedPnl < 0) return "loss";
  return "breakeven";
}

export function calculateTradePerformance(
  input: TradeJournalEntryInput,
): TradePerformance {
  const normalized = normalizeTradeJournalInput(input);
  const status = deriveTradeStatus(normalized);
  if (status === "open" || normalized.exitPrice === null) {
    return {
      status,
      realizedPnl: null,
      returnPercent: null,
      outcome: null,
    };
  }

  const priceDifference =
    normalized.direction === "long"
      ? normalized.exitPrice - normalized.entryPrice
      : normalized.entryPrice - normalized.exitPrice;
  const realizedPnl = priceDifference * normalized.quantity;
  const returnPercent = (priceDifference / normalized.entryPrice) * 100;

  return {
    status,
    realizedPnl,
    returnPercent,
    outcome: classifyTradeOutcome(realizedPnl),
  };
}

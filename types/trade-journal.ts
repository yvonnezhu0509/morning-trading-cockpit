export const TRADE_DIRECTIONS = ["long", "short"] as const;

export type TradeDirection = (typeof TRADE_DIRECTIONS)[number];

export type TradeStatus = "open" | "closed";

export type TradeOutcome = "win" | "loss" | "breakeven";

export type TradeJournalPlaybookSnapshot = {
  schemaVersion: 1;
  playbookId: string;
  name: string;
  category: string | null;
  direction: "long" | "short" | "both";
  playbookUpdatedAt: string;
  capturedAt: string;
};

export type TradeJournalNarrativeFields = {
  thesis: string | null;
  entryReason: string | null;
  exitReason: string | null;
  whatWentWell: string | null;
  whatWentWrong: string | null;
  lesson: string | null;
};

export type TradeJournalNarrativeInput = {
  [Key in keyof TradeJournalNarrativeFields]?: string | null;
};

export type TradeJournalEntryInput = TradeJournalNarrativeInput & {
  tradeDate: string;
  ticker: string;
  direction: TradeDirection;
  entryPrice: number;
  quantity: number;
  exitDate: string | null;
  exitPrice: number | null;
  playbookId?: string | null;
};

export type NormalizedTradeJournalEntryInput = TradeJournalNarrativeFields &
  Omit<
    TradeJournalEntryInput,
    keyof TradeJournalNarrativeInput | "playbookId"
  > & {
    playbookId: string | null;
  };

export type CreateTradeJournalEntryInput = TradeJournalEntryInput;

export type UpdateTradeJournalEntryInput = TradeJournalEntryInput;

export type TradeJournalEntry = NormalizedTradeJournalEntryInput & {
  id: string;
  playbookSnapshot: TradeJournalPlaybookSnapshot | null;
  createdAt: string;
  updatedAt: string;
};

export type TradePerformance = {
  status: TradeStatus;
  realizedPnl: number | null;
  returnPercent: number | null;
  outcome: TradeOutcome | null;
};

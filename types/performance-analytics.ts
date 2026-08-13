import type { PlaybookDirection } from "@/types/playbook";
import type {
  TradeDirection,
  TradeJournalPlaybookSnapshot,
} from "@/types/trade-journal";

export const NO_PLAYBOOK_FILTER = "no-playbook" as const;

export type PerformanceTrade = {
  id: string;
  tradeDate: string;
  exitDate: string;
  ticker: string;
  direction: TradeDirection;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  playbookId: string | null;
  playbookSnapshot: TradeJournalPlaybookSnapshot | null;
};

export type PerformanceDirectionFilter = "all" | TradeDirection;
export type PerformancePlaybookFilter =
  | "all"
  | typeof NO_PLAYBOOK_FILTER
  | string;

export type PerformanceFilters = {
  fromDate: string;
  toDate: string;
  ticker: string;
  direction: PerformanceDirectionFilter;
  playbook: PerformancePlaybookFilter;
};

export type PerformanceMetrics = {
  sampleCount: number;
  realizedPnl: number;
  winRatePercent: number | null;
  averageReturnPercent: number | null;
  averageWin: number | null;
  averageLoss: number | null;
  payoffRatio: number | null;
  expectancy: number | null;
};

export type DirectionPerformance = {
  direction: TradeDirection;
  metrics: PerformanceMetrics;
};

export type PlaybookPerformanceGroup = {
  playbookId: string | null;
  snapshot: TradeJournalPlaybookSnapshot | null;
  metrics: PerformanceMetrics;
};

export type PlaybookPerformanceDisplay = PlaybookPerformanceGroup & {
  name: string | null;
  category: string | null;
  direction: PlaybookDirection | null;
  status: "active" | "archived" | "historical" | "unlinked";
};

export type PerformancePlaybookOption = {
  value: string;
  name: string | null;
  status: PlaybookPerformanceDisplay["status"];
};

export type PerformanceAnalyticsDataset = {
  totalJournalTrades: number;
  closedTrades: PerformanceTrade[];
};

export type PerformancePopulationState =
  | "no-trades"
  | "no-closed"
  | "no-filtered"
  | "ready";

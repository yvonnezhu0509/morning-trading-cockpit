import {
  calculateTradePerformance,
  isValidTradeDate,
  normalizeTradeTicker,
} from "./trade-journal";
import type { Playbook } from "@/types/playbook";
import {
  NO_PLAYBOOK_FILTER,
  type DirectionPerformance,
  type PerformanceFilters,
  type PerformanceMetrics,
  type PerformancePlaybookOption,
  type PerformancePopulationState,
  type PerformanceTrade,
  type PlaybookPerformanceDisplay,
  type PlaybookPerformanceGroup,
} from "../types/performance-analytics";

export const EMPTY_PERFORMANCE_FILTERS: PerformanceFilters = {
  fromDate: "",
  toDate: "",
  ticker: "",
  direction: "all",
  playbook: "all",
};

function isFilterDate(value: string): boolean {
  return value === "" || isValidTradeDate(value);
}

export function applyPerformanceFilters(
  trades: readonly PerformanceTrade[],
  filters: PerformanceFilters,
): PerformanceTrade[] {
  const ticker = normalizeTradeTicker(filters.ticker);
  const fromDate = isFilterDate(filters.fromDate) ? filters.fromDate : "";
  const toDate = isFilterDate(filters.toDate) ? filters.toDate : "";

  return trades.filter((trade) => {
    const matchesPlaybook =
      filters.playbook === "all" ||
      (filters.playbook === NO_PLAYBOOK_FILTER
        ? trade.playbookId === null
        : trade.playbookId === filters.playbook);

    return (
      (!fromDate || trade.exitDate >= fromDate) &&
      (!toDate || trade.exitDate <= toDate) &&
      (!ticker || trade.ticker.includes(ticker)) &&
      (filters.direction === "all" || trade.direction === filters.direction) &&
      matchesPlaybook
    );
  });
}

export function getPerformancePopulationState(
  totalJournalTrades: number,
  closedTradeCount: number,
  filteredTradeCount: number,
): PerformancePopulationState {
  if (totalJournalTrades === 0) return "no-trades";
  if (closedTradeCount === 0) return "no-closed";
  if (filteredTradeCount === 0) return "no-filtered";
  return "ready";
}

export function aggregatePerformance(
  trades: readonly PerformanceTrade[],
): PerformanceMetrics {
  let realizedPnl = 0;
  let returnTotal = 0;
  let wins = 0;
  let losses = 0;
  let winTotal = 0;
  let lossTotal = 0;

  for (const trade of trades) {
    const performance = calculateTradePerformance({
      tradeDate: trade.tradeDate,
      ticker: trade.ticker,
      direction: trade.direction,
      entryPrice: trade.entryPrice,
      quantity: trade.quantity,
      exitDate: trade.exitDate,
      exitPrice: trade.exitPrice,
      playbookId: trade.playbookId,
    });
    const pnl = performance.realizedPnl ?? 0;
    const returnPercent = performance.returnPercent ?? 0;

    realizedPnl += pnl;
    returnTotal += returnPercent;
    if (pnl > 0) {
      wins += 1;
      winTotal += pnl;
    } else if (pnl < 0) {
      losses += 1;
      lossTotal += pnl;
    }
  }

  const sampleCount = trades.length;
  const averageWin = wins > 0 ? winTotal / wins : null;
  const averageLoss = losses > 0 ? lossTotal / losses : null;

  return {
    sampleCount,
    realizedPnl,
    winRatePercent: sampleCount > 0 ? (wins / sampleCount) * 100 : null,
    averageReturnPercent: sampleCount > 0 ? returnTotal / sampleCount : null,
    averageWin,
    averageLoss,
    payoffRatio:
      averageWin !== null && averageLoss !== null
        ? averageWin / Math.abs(averageLoss)
        : null,
    expectancy: sampleCount > 0 ? realizedPnl / sampleCount : null,
  };
}

export function groupPerformanceByDirection(
  trades: readonly PerformanceTrade[],
): DirectionPerformance[] {
  return (["long", "short"] as const).map((direction) => ({
    direction,
    metrics: aggregatePerformance(
      trades.filter((trade) => trade.direction === direction),
    ),
  }));
}

function newestSnapshot(
  current: PerformanceTrade["playbookSnapshot"],
  candidate: PerformanceTrade["playbookSnapshot"],
): PerformanceTrade["playbookSnapshot"] {
  if (!candidate) return current;
  if (!current || candidate.capturedAt > current.capturedAt) return candidate;
  return current;
}

export function groupPerformanceByPlaybook(
  trades: readonly PerformanceTrade[],
): PlaybookPerformanceGroup[] {
  const groups = new Map<
    string | null,
    { trades: PerformanceTrade[]; snapshot: PerformanceTrade["playbookSnapshot"] }
  >();

  for (const trade of trades) {
    const current = groups.get(trade.playbookId);
    if (current) {
      current.trades.push(trade);
      current.snapshot = newestSnapshot(current.snapshot, trade.playbookSnapshot);
    } else {
      groups.set(trade.playbookId, {
        trades: [trade],
        snapshot: trade.playbookSnapshot,
      });
    }
  }

  return [...groups.entries()]
    .toSorted(([left], [right]) => String(left ?? "").localeCompare(String(right ?? "")))
    .map(([playbookId, group]) => ({
      playbookId,
      snapshot: group.snapshot,
      metrics: aggregatePerformance(group.trades),
    }));
}

export function resolvePlaybookPerformance(
  groups: readonly PlaybookPerformanceGroup[],
  playbooks: readonly Playbook[],
): PlaybookPerformanceDisplay[] {
  const playbookById = new Map(playbooks.map((playbook) => [playbook.id, playbook]));

  return groups.map((group) => {
    if (group.playbookId === null) {
      return {
        ...group,
        name: null,
        category: null,
        direction: null,
        status: "unlinked" as const,
      };
    }

    const current = playbookById.get(group.playbookId);
    if (current) {
      return {
        ...group,
        name: current.name,
        category: current.category,
        direction: current.direction,
        status: current.active ? "active" as const : "archived" as const,
      };
    }

    return {
      ...group,
      name: group.snapshot?.name ?? null,
      category: group.snapshot?.category ?? null,
      direction: group.snapshot?.direction ?? null,
      status: "historical" as const,
    };
  });
}

export function getPerformancePlaybookOptions(
  trades: readonly PerformanceTrade[],
  playbooks: readonly Playbook[],
): PerformancePlaybookOption[] {
  return resolvePlaybookPerformance(groupPerformanceByPlaybook(trades), playbooks)
    .map((group) => ({
      value: group.playbookId ?? NO_PLAYBOOK_FILTER,
      name: group.name,
      status: group.status,
    }))
    .toSorted(
      (left, right) =>
        Number(left.status === "unlinked") - Number(right.status === "unlinked") ||
        String(left.name ?? "").localeCompare(String(right.name ?? "")) ||
        left.value.localeCompare(right.value),
    );
}

export async function collectPerformancePages<T>(
  pageSize: number,
  fetchPage: (from: number, to: number) => Promise<readonly T[]>,
): Promise<T[]> {
  if (!Number.isInteger(pageSize) || pageSize <= 0) {
    throw new Error("Invalid performance page size");
  }

  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const page = await fetchPage(from, from + pageSize - 1);
    rows.push(...page);
    if (page.length < pageSize) return rows;
  }
}

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { registerHooks } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && context.parentURL) {
      const resolved = new URL(specifier, context.parentURL);
      if (!extname(resolved.pathname)) {
        return nextResolve(`${specifier}.ts`, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const {
  aggregatePerformance,
  applyPerformanceFilters,
  collectPerformancePages,
  EMPTY_PERFORMANCE_FILTERS,
  getPerformancePlaybookOptions,
  getPerformancePopulationState,
  groupPerformanceByDirection,
  groupPerformanceByPlaybook,
  resolvePlaybookPerformance,
} = await import("../lib/performance-analytics.ts");
const { calculateTradePerformance } = await import("../lib/trade-journal.ts");

const PLAYBOOK_A = "11111111-1111-4111-8111-111111111111";
const PLAYBOOK_B = "22222222-2222-4222-8222-222222222222";

function snapshot(playbookId, name, capturedAt) {
  return {
    schemaVersion: 1,
    playbookId,
    name,
    category: "Momentum",
    direction: "both",
    playbookUpdatedAt: capturedAt,
    capturedAt,
  };
}

function trade(overrides = {}) {
  const playbookId = overrides.playbookId ?? null;
  return {
    id: overrides.id ?? "trade-1",
    tradeDate: overrides.tradeDate ?? "2026-08-01",
    exitDate: overrides.exitDate ?? "2026-08-01",
    ticker: overrides.ticker ?? "NVDA",
    direction: overrides.direction ?? "long",
    entryPrice: overrides.entryPrice ?? 100,
    exitPrice: overrides.exitPrice ?? 110,
    quantity: overrides.quantity ?? 1,
    playbookId,
    playbookSnapshot:
      playbookId === null
        ? null
        : overrides.playbookSnapshot ??
          snapshot(playbookId, "Opening Range", "2026-08-01T15:00:00.000Z"),
  };
}

function closeTo(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 1e-10, `${message}: ${actual} !== ${expected}`);
}

const empty = aggregatePerformance([]);
assert.deepEqual(empty, {
  sampleCount: 0,
  realizedPnl: 0,
  winRatePercent: null,
  averageReturnPercent: null,
  averageWin: null,
  averageLoss: null,
  payoffRatio: null,
  expectancy: null,
});
assert.equal(getPerformancePopulationState(0, 0, 0), "no-trades");
assert.equal(getPerformancePopulationState(3, 0, 0), "no-closed");
assert.equal(getPerformancePopulationState(3, 2, 0), "no-filtered");
assert.equal(getPerformancePopulationState(3, 2, 1), "ready");

const winner = trade({ id: "winner", quantity: 2, exitPrice: 110 });
const loser = trade({ id: "loser", exitPrice: 95 });
const breakeven = trade({ id: "flat", exitPrice: 100 });
const mixed = aggregatePerformance([winner, loser, breakeven]);
assert.equal(mixed.sampleCount, 3);
assert.equal(mixed.realizedPnl, 15);
closeTo(mixed.winRatePercent, 100 / 3, "breakeven stays in win-rate denominator");
closeTo(mixed.averageReturnPercent, 5 / 3, "returns are trade weighted");
assert.equal(mixed.averageWin, 20);
assert.equal(mixed.averageLoss, -5);
assert.equal(mixed.payoffRatio, 4);
assert.equal(mixed.expectancy, 5);

const onlyWinner = aggregatePerformance([winner]);
assert.equal(onlyWinner.averageLoss, null);
assert.equal(onlyWinner.payoffRatio, null);
const onlyLoser = aggregatePerformance([loser]);
assert.equal(onlyLoser.averageWin, null);
assert.equal(onlyLoser.payoffRatio, null);
const onlyFlat = aggregatePerformance([breakeven]);
assert.equal(onlyFlat.winRatePercent, 0);
assert.equal(onlyFlat.expectancy, 0);

const shortWinner = trade({
  id: "short-win",
  direction: "short",
  entryPrice: 80,
  exitPrice: 70,
  quantity: 1.5,
});
const shortLoser = trade({
  id: "short-loss",
  direction: "short",
  entryPrice: 80,
  exitPrice: 84,
  quantity: 0.25,
});
assert.equal(aggregatePerformance([shortWinner]).realizedPnl, 15);
assert.equal(aggregatePerformance([shortLoser]).realizedPnl, -1);
assert.deepEqual(
  groupPerformanceByDirection([winner, shortWinner]).map((row) => row.metrics.sampleCount),
  [1, 1],
);

for (const item of [winner, loser, breakeven, shortWinner, shortLoser]) {
  const journal = calculateTradePerformance({
    tradeDate: item.tradeDate,
    ticker: item.ticker,
    direction: item.direction,
    entryPrice: item.entryPrice,
    exitDate: item.exitDate,
    exitPrice: item.exitPrice,
    quantity: item.quantity,
    playbookId: item.playbookId,
  });
  const analytics = aggregatePerformance([item]);
  assert.equal(analytics.realizedPnl, journal.realizedPnl);
  assert.equal(analytics.averageReturnPercent, journal.returnPercent);
}

const dated = [
  trade({ id: "from", exitDate: "2026-08-01", ticker: "AMD" }),
  trade({ id: "inside", exitDate: "2026-08-02", direction: "short" }),
  trade({ id: "to", exitDate: "2026-08-03", playbookId: PLAYBOOK_A }),
  trade({ id: "outside", exitDate: "2026-08-04", playbookId: PLAYBOOK_B }),
];
assert.deepEqual(
  applyPerformanceFilters(dated, {
    ...EMPTY_PERFORMANCE_FILTERS,
    fromDate: "2026-08-01",
    toDate: "2026-08-03",
  }).map(({ id }) => id),
  ["from", "inside", "to"],
  "exit-date boundaries must be inclusive raw calendar dates",
);
const originalTimezone = process.env.TZ;
process.env.TZ = "Pacific/Kiritimati";
assert.deepEqual(
  applyPerformanceFilters(dated, {
    ...EMPTY_PERFORMANCE_FILTERS,
    fromDate: "2026-08-01",
    toDate: "2026-08-01",
  }).map(({ id }) => id),
  ["from"],
  "calendar-date filtering must not depend on browser timezone",
);
if (originalTimezone === undefined) delete process.env.TZ;
else process.env.TZ = originalTimezone;
assert.deepEqual(
  applyPerformanceFilters(dated, { ...EMPTY_PERFORMANCE_FILTERS, ticker: " amd " }).map(({ id }) => id),
  ["from"],
);
assert.deepEqual(
  applyPerformanceFilters(dated, { ...EMPTY_PERFORMANCE_FILTERS, direction: "short" }).map(({ id }) => id),
  ["inside"],
);
assert.deepEqual(
  applyPerformanceFilters(dated, { ...EMPTY_PERFORMANCE_FILTERS, playbook: PLAYBOOK_A }).map(({ id }) => id),
  ["to"],
);
assert.deepEqual(
  applyPerformanceFilters(dated, { ...EMPTY_PERFORMANCE_FILTERS, playbook: "no-playbook" }).map(({ id }) => id),
  ["from", "inside"],
);
assert.equal(
  applyPerformanceFilters(dated, { ...EMPTY_PERFORMANCE_FILTERS, ticker: "MSFT" }).length,
  0,
);

const oldSnapshot = snapshot(PLAYBOOK_A, "Old Name", "2026-08-01T10:00:00.000Z");
const newSnapshot = snapshot(PLAYBOOK_A, "Renamed Snapshot", "2026-08-03T10:00:00.000Z");
const grouped = groupPerformanceByPlaybook([
  trade({ id: "a-old", playbookId: PLAYBOOK_A, playbookSnapshot: oldSnapshot }),
  trade({ id: "a-new", playbookId: PLAYBOOK_A, playbookSnapshot: newSnapshot }),
  trade({ id: "b", playbookId: PLAYBOOK_B, playbookSnapshot: snapshot(PLAYBOOK_B, "Renamed Snapshot", "2026-08-02T10:00:00.000Z") }),
  trade({ id: "unlinked" }),
]);
assert.equal(grouped.length, 3, "IDs, not snapshot names, define Playbook groups");
assert.equal(grouped.find((group) => group.playbookId === PLAYBOOK_A)?.metrics.sampleCount, 2);
assert.equal(grouped.find((group) => group.playbookId === PLAYBOOK_A)?.snapshot?.name, "Renamed Snapshot");

const currentPlaybook = {
  id: PLAYBOOK_A,
  name: "Current Name",
  category: "Breakout",
  direction: "both",
  active: false,
  description: "Setup",
  marketConditions: null,
  entryCriteria: [],
  invalidationConditions: [],
  managementRules: [],
  riskRules: [],
  mistakesToAvoid: [],
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-08-04T00:00:00.000Z",
};
const resolvedCurrent = resolvePlaybookPerformance(grouped, [currentPlaybook]);
assert.equal(resolvedCurrent.find((group) => group.playbookId === PLAYBOOK_A)?.name, "Current Name");
assert.equal(resolvedCurrent.find((group) => group.playbookId === PLAYBOOK_A)?.status, "archived");
const resolvedFallback = resolvePlaybookPerformance(grouped, []);
assert.equal(resolvedFallback.find((group) => group.playbookId === PLAYBOOK_A)?.name, "Renamed Snapshot");
assert.equal(resolvedFallback.find((group) => group.playbookId === PLAYBOOK_A)?.status, "historical");
assert.equal(resolvedFallback.find((group) => group.playbookId === null)?.status, "unlinked");
assert.equal(getPerformancePlaybookOptions(dated, []).length, 3);

const mutationInput = [winner, loser, shortWinner];
const before = structuredClone(mutationInput);
assert.deepEqual(aggregatePerformance(mutationInput), aggregatePerformance(mutationInput));
groupPerformanceByDirection(mutationInput);
groupPerformanceByPlaybook(mutationInput);
applyPerformanceFilters(mutationInput, EMPTY_PERFORMANCE_FILTERS);
assert.deepEqual(mutationInput, before, "analytics functions must not mutate input");

const paginationSource = ["a", "b", "c", "d", "e"];
const ranges = [];
const paginated = await collectPerformancePages(2, async (from, to) => {
  ranges.push([from, to]);
  return paginationSource.slice(from, to + 1);
});
assert.deepEqual(paginated, paginationSource);
assert.deepEqual(ranges, [[0, 1], [2, 3], [4, 5]]);

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const projectDirectory = join(scriptDirectory, "..");
const loaderSource = readFileSync(
  join(projectDirectory, "lib", "performance-analytics-supabase.ts"),
  "utf8",
);
assert.match(loaderSource, /\.not\("exit_date", "is", null\)/);
assert.match(loaderSource, /\.not\("exit_price", "is", null\)/);
const exitOrder = loaderSource.indexOf('.order("exit_date", { ascending: true })');
const idOrder = loaderSource.indexOf('.order("id", { ascending: true })');
const rangeCall = loaderSource.indexOf(".range(from, to)");
assert.ok(exitOrder >= 0 && idOrder > exitOrder && rangeCall > idOrder);
assert.doesNotMatch(loaderSource, /thesis|entry_reason|exit_reason|what_went|lesson/);

console.log("Performance Analytics behavioral self-check passed.");

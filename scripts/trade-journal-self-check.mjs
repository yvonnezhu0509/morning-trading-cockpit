import assert from "node:assert/strict";
import {
  calculateTradePerformance,
  classifyTradeOutcome,
  normalizeTradeJournalInput,
  normalizeTradeTicker,
  TradeJournalValidationError,
} from "../lib/trade-journal.ts";

const OPEN_TRADE = {
  tradeDate: "2026-08-11",
  ticker: "NVDA",
  direction: "long",
  entryPrice: 100,
  quantity: 2.5,
  exitDate: null,
  exitPrice: null,
};

function expectValidationError(input, code) {
  assert.throws(
    () => normalizeTradeJournalInput(input),
    (error) =>
      error instanceof TradeJournalValidationError && error.code === code,
    `expected ${code}`,
  );
}

const longPerformance = calculateTradePerformance({
  ...OPEN_TRADE,
  exitDate: "2026-08-11",
  exitPrice: 110,
});
assert.deepEqual(longPerformance, {
  status: "closed",
  realizedPnl: 25,
  returnPercent: 10,
  outcome: "win",
});

const shortPerformance = calculateTradePerformance({
  ...OPEN_TRADE,
  direction: "short",
  exitDate: "2026-08-11",
  exitPrice: 90,
});
assert.deepEqual(shortPerformance, {
  status: "closed",
  realizedPnl: 25,
  returnPercent: 10,
  outcome: "win",
});

assert.deepEqual(calculateTradePerformance(OPEN_TRADE), {
  status: "open",
  realizedPnl: null,
  returnPercent: null,
  outcome: null,
});

assert.equal(normalizeTradeTicker("  brk.b  "), "BRK.B");
assert.equal(
  normalizeTradeJournalInput({ ...OPEN_TRADE, ticker: " brk.b " }).ticker,
  "BRK.B",
);
expectValidationError({ ...OPEN_TRADE, ticker: "BRK/B" }, "INVALID_TICKER");

expectValidationError({ ...OPEN_TRADE, entryPrice: 0 }, "INVALID_ENTRY_PRICE");
expectValidationError({ ...OPEN_TRADE, entryPrice: -1 }, "INVALID_ENTRY_PRICE");
expectValidationError({ ...OPEN_TRADE, quantity: 0 }, "INVALID_QUANTITY");
expectValidationError({ ...OPEN_TRADE, quantity: -1 }, "INVALID_QUANTITY");

expectValidationError(
  { ...OPEN_TRADE, exitDate: "2026-08-11", exitPrice: null },
  "INCOMPLETE_EXIT",
);
expectValidationError(
  { ...OPEN_TRADE, exitDate: null, exitPrice: 110 },
  "INCOMPLETE_EXIT",
);
expectValidationError(
  { ...OPEN_TRADE, exitDate: "2026-08-10", exitPrice: 110 },
  "EXIT_BEFORE_TRADE_DATE",
);

const normalizedText = normalizeTradeJournalInput({
  ...OPEN_TRADE,
  thesis: "   ",
  entryReason: " Breakout confirmation ",
  exitReason: null,
  whatWentWell: "\n",
  whatWentWrong: undefined,
  lesson: "  Wait for volume.  ",
});
assert.equal(normalizedText.thesis, null);
assert.equal(normalizedText.entryReason, "Breakout confirmation");
assert.equal(normalizedText.exitReason, null);
assert.equal(normalizedText.whatWentWell, null);
assert.equal(normalizedText.whatWentWrong, null);
assert.equal(normalizedText.lesson, "Wait for volume.");

assert.equal(classifyTradeOutcome(0.01), "win");
assert.equal(classifyTradeOutcome(-0.01), "loss");
assert.equal(classifyTradeOutcome(0), "breakeven");
assert.equal(
  calculateTradePerformance({
    ...OPEN_TRADE,
    exitDate: "2026-08-11",
    exitPrice: 100,
  }).outcome,
  "breakeven",
);

console.log("Trade Journal domain self-check passed.");

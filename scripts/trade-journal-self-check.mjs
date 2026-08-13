import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  calculateTradePerformance,
  classifyTradeOutcome,
  normalizeTradeJournalInput,
  normalizeTradeTicker,
  TradeJournalValidationError,
} from "../lib/trade-journal.ts";
import {
  getTradeJournalPlaybookOptions,
  parseTradeJournalPlaybookSnapshot,
} from "../lib/trade-journal-playbook.ts";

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
assert.equal(normalizeTradeJournalInput(OPEN_TRADE).playbookId, null);

assert.equal(normalizeTradeTicker("  brk.b  "), "BRK.B");
assert.equal(
  normalizeTradeJournalInput({ ...OPEN_TRADE, ticker: " brk.b " }).ticker,
  "BRK.B",
);

const ACTIVE_ID = "11111111-1111-4111-8111-111111111111";
const ARCHIVED_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_ARCHIVED_ID = "33333333-3333-4333-8333-333333333333";
const snapshotRow = {
  schema_version: 1,
  playbook_id: ARCHIVED_ID,
  name: "Opening Range Breakout",
  category: "Momentum",
  direction: "long",
  playbook_updated_at: "2026-08-12T10:00:00.000Z",
  captured_at: "2026-08-13T10:00:00.000Z",
};
const snapshot = parseTradeJournalPlaybookSnapshot(snapshotRow, ARCHIVED_ID);
assert.deepEqual(snapshot, {
  schemaVersion: 1,
  playbookId: ARCHIVED_ID,
  name: "Opening Range Breakout",
  category: "Momentum",
  direction: "long",
  playbookUpdatedAt: "2026-08-12T10:00:00.000Z",
  capturedAt: "2026-08-13T10:00:00.000Z",
});
assert.equal(
  parseTradeJournalPlaybookSnapshot(snapshotRow, ACTIVE_ID),
  null,
  "snapshot and foreign-key identities must match",
);
assert.equal(
  parseTradeJournalPlaybookSnapshot({ ...snapshotRow, schema_version: 2 }),
  null,
);

function playbook(id, name, active) {
  return {
    id,
    name,
    category: "Momentum",
    direction: "long",
    active,
    description: "Repeatable setup",
    marketConditions: null,
    entryCriteria: [],
    invalidationConditions: [],
    managementRules: [],
    riskRules: [],
    mistakesToAvoid: [],
    createdAt: "2026-08-11T10:00:00.000Z",
    updatedAt: "2026-08-12T10:00:00.000Z",
  };
}

const playbooks = [
  playbook(ACTIVE_ID, "Active setup", true),
  playbook(ARCHIVED_ID, "Renamed current setup", false),
  playbook(OTHER_ARCHIVED_ID, "Other archived setup", false),
];
assert.deepEqual(
  getTradeJournalPlaybookOptions(playbooks).map(({ id }) => id),
  [ACTIVE_ID],
  "create selector must contain only active Playbooks",
);
const editOptions = getTradeJournalPlaybookOptions(playbooks, snapshot);
assert.deepEqual(
  editOptions.map(({ id }) => id),
  [ACTIVE_ID, ARCHIVED_ID],
  "edit selector must contain active Playbooks plus its own archived Playbook",
);
assert.equal(editOptions[1].name, "Renamed current setup");
assert.equal(editOptions[1].status, "archived");
const snapshotOnlyOptions = getTradeJournalPlaybookOptions([], snapshot);
assert.deepEqual(snapshotOnlyOptions, [{
  id: ARCHIVED_ID,
  name: "Opening Range Breakout",
  category: "Momentum",
  direction: "long",
  status: "historical",
}]);

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const projectDirectory = join(scriptDirectory, "..");
const migrationDirectory = join(projectDirectory, "supabase", "migrations");
const linkageMigrations = readdirSync(migrationDirectory).filter((file) =>
  /_link_trade_journal_playbooks\.sql$/.test(file),
);
assert.equal(linkageMigrations.length, 1, "expected one Journal/Playbook linkage migration");
const migration = readFileSync(join(migrationDirectory, linkageMigrations[0]), "utf8");

assert.match(migration, /add column if not exists playbook_id uuid/i);
assert.match(migration, /add column if not exists playbook_snapshot jsonb/i);
assert.match(
  migration,
  /foreign key \(user_id, playbook_id\)[\s\S]*?references public\.playbooks \(user_id, id\)[\s\S]*?on delete restrict/i,
  "cross-user safety requires the composite tenant key and restricted deletion",
);
assert.match(
  migration,
  /on public\.trade_journal_entries \(user_id, playbook_id, trade_date desc\)[\s\S]*?where playbook_id is not null/i,
);
assert.match(
  migration,
  /if new\.playbook_id is null then[\s\S]*?new\.playbook_snapshot = null;[\s\S]*?return new;/i,
  "unlinking must clear both fields",
);
const unchangedBranch = migration.match(
  /if tg_op = 'UPDATE'[\s\S]*?new\.playbook_id is not distinct from old\.playbook_id[\s\S]*?end if;/i,
)?.[0];
assert.ok(unchangedBranch, "same-Playbook update branch must exist");
assert.match(unchangedBranch, /new\.playbook_snapshot = old\.playbook_snapshot;/i);
assert.match(unchangedBranch, /return new;/i);
assert.ok(
  migration.indexOf(unchangedBranch) < migration.indexOf("select playbook.*"),
  "same-Playbook historical edits must return before checking active status",
);
assert.match(
  migration,
  /where playbook\.user_id = new\.user_id[\s\S]*?playbook\.id = new\.playbook_id[\s\S]*?playbook\.active = true/i,
  "new links and relinks must target an active same-user Playbook",
);
assert.match(migration, /new\.playbook_snapshot = jsonb_build_object/i);
assert.match(migration, /'schema_version', 1/i);

const journalClient = readFileSync(
  join(projectDirectory, "lib", "trade-journal-supabase.ts"),
  "utf8",
);
const payloadMapper = journalClient.match(
  /function mapInputToPayload[\s\S]*?\n}\n\nfunction throwDatabaseError/,
)?.[0];
assert.ok(payloadMapper, "Journal payload mapper must remain inspectable");
assert.match(payloadMapper, /playbook_id: normalized\.playbookId/);
assert.doesNotMatch(
  payloadMapper,
  /playbook_snapshot\s*:/,
  "the browser must never author the snapshot",
);

const journalEntrySource = readFileSync(
  join(projectDirectory, "components", "trade-journal", "trade-journal-entry.tsx"),
  "utf8",
);
assert.match(
  journalEntrySource,
  /const snapshot = entry\.playbookSnapshot;[\s\S]*?snapshot\.name/,
  "Journal rendering must use the historical snapshot",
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

console.log("Trade Journal linkage and domain self-check passed.");

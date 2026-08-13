import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  normalizePlaybookInput,
  normalizePlaybookRuleList,
  PLAYBOOK_CATEGORY_MAX_LENGTH,
  PLAYBOOK_DESCRIPTION_MAX_LENGTH,
  PLAYBOOK_NAME_MAX_LENGTH,
  PLAYBOOK_RULE_MAX_LENGTH,
  PlaybookValidationError,
} from "../lib/playbook.ts";

const VALID_INPUT = {
  name: "Gap and hold",
  category: "Momentum",
  direction: "both",
  active: true,
  description: "Trade a sustained opening gap only after confirmation.",
  marketConditions: "Constructive breadth with sector confirmation.",
  entryCriteria: ["Opening range holds", "Volume remains elevated"],
  invalidationConditions: ["Opening range fails"],
  managementRules: ["Scale only after confirmation"],
  riskRules: ["Size from the invalidation level"],
  mistakesToAvoid: ["Do not chase the first candle"],
};

function expectValidationError(input, code) {
  assert.throws(
    () => normalizePlaybookInput(input),
    (error) => error instanceof PlaybookValidationError && error.code === code,
    `expected ${code}`,
  );
}

for (const direction of ["long", "short", "both"]) {
  assert.equal(normalizePlaybookInput({ ...VALID_INPUT, direction }).direction, direction);
}
expectValidationError({ ...VALID_INPUT, direction: "neutral" }, "INVALID_DIRECTION");

assert.equal(
  normalizePlaybookInput({ ...VALID_INPUT, name: "  Gap and hold  " }).name,
  "Gap and hold",
);
expectValidationError({ ...VALID_INPUT, name: "   " }, "INVALID_NAME");
expectValidationError({ ...VALID_INPUT, description: "\n  " }, "INVALID_DESCRIPTION");

assert.equal(normalizePlaybookInput({ ...VALID_INPUT, category: "  " }).category, null);
assert.equal(
  normalizePlaybookInput({ ...VALID_INPUT, category: "  Earnings  " }).category,
  "Earnings",
);

assert.deepEqual(normalizePlaybookRuleList(" First rule \n\n Second rule  "), [
  "First rule",
  "Second rule",
]);
const duplicateRules = normalizePlaybookInput({
  ...VALID_INPUT,
  entryCriteria: ["  Confirm volume  ", "", "Confirm volume", " Hold support "],
}).entryCriteria;
assert.deepEqual(duplicateRules, ["Confirm volume", "Confirm volume", "Hold support"]);
assert.deepEqual(
  normalizePlaybookInput({
    ...VALID_INPUT,
    entryCriteria: [],
    invalidationConditions: [],
    managementRules: [],
    riskRules: [],
    mistakesToAvoid: [],
  }).entryCriteria,
  [],
);
expectValidationError(
  { ...VALID_INPUT, managementRules: ["Valid rule", 42] },
  "INVALID_RULE_LIST",
);

expectValidationError(
  { ...VALID_INPUT, name: "N".repeat(PLAYBOOK_NAME_MAX_LENGTH + 1) },
  "NAME_TOO_LONG",
);
expectValidationError(
  {
    ...VALID_INPUT,
    description: "D".repeat(PLAYBOOK_DESCRIPTION_MAX_LENGTH + 1),
  },
  "DESCRIPTION_TOO_LONG",
);
expectValidationError(
  { ...VALID_INPUT, category: "C".repeat(PLAYBOOK_CATEGORY_MAX_LENGTH + 1) },
  "CATEGORY_TOO_LONG",
);
expectValidationError(
  {
    ...VALID_INPUT,
    riskRules: ["R".repeat(PLAYBOOK_RULE_MAX_LENGTH + 1)],
  },
  "RULE_TOO_LONG",
);

assert.equal(normalizePlaybookInput({ ...VALID_INPUT, active: false }).active, false);

const normalizedOnce = normalizePlaybookInput({
  ...VALID_INPUT,
  name: "  Gap and hold ",
  category: " Momentum ",
  description: " Trade a sustained opening gap only after confirmation. ",
  marketConditions: "  ",
  managementRules: [" First ", "", " Second "],
});
assert.deepEqual(normalizePlaybookInput(normalizedOnce), normalizedOnce);

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const migrationDirectory = join(scriptDirectory, "..", "supabase", "migrations");
const playbookMigrations = readdirSync(migrationDirectory).filter((file) =>
  /_create_playbooks\.sql$/.test(file),
);
assert.equal(playbookMigrations.length, 1, "expected exactly one Playbook migration");
const migration = readFileSync(join(migrationDirectory, playbookMigrations[0]), "utf8");

assert.match(migration, /alter table public\.playbooks enable row level security;/i);
for (const operation of ["select", "insert", "update", "delete"]) {
  assert.match(
    migration,
    new RegExp(`create policy playbooks_${operation}_own[\\s\\S]*?for ${operation}`, "i"),
  );
}
assert.match(
  migration,
  /create unique index[\s\S]*?on public\.playbooks\s*\(user_id,\s*lower\(btrim\(name\)\)\)/i,
);
assert.match(migration, /\(select auth\.uid\(\)\) = user_id/i);

const linkageMigrations = readdirSync(migrationDirectory).filter((file) =>
  /_link_trade_journal_playbooks\.sql$/.test(file),
);
assert.equal(linkageMigrations.length, 1, "expected one Journal/Playbook linkage migration");
const linkageMigration = readFileSync(
  join(migrationDirectory, linkageMigrations[0]),
  "utf8",
);
assert.match(
  linkageMigration,
  /constraint playbooks_user_id_id_unique unique \(user_id, id\)/i,
);
assert.match(linkageMigration, /on delete restrict/i);

const clientSource = readFileSync(
  join(scriptDirectory, "..", "lib", "playbook-supabase.ts"),
  "utf8",
);
assert.match(clientSource, /trade_journal_entries_user_playbook_fkey/);
assert.match(clientSource, /code[^\n]*23503/);
assert.match(clientSource, /PlaybookError\("PLAYBOOK_IN_USE"\)/);

console.log("Playbook linkage and foundation self-check passed.");

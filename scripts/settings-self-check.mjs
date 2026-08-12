import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_USER_PREFERENCE_LOCALE,
  isUserPreferenceLocale,
  mapUserPreferencesRow,
  normalizeUserPreferenceLocale,
  normalizeUserPreferencesInput,
  resolveInitialUserPreferenceLocale,
  UserPreferencesValidationError,
} from "../lib/user-preferences.ts";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_USER_ID = "22222222-2222-4222-8222-222222222222";
const VALID_ROW = {
  user_id: USER_ID,
  locale: "en-US",
  created_at: "2026-08-12T10:00:00.000Z",
  updated_at: "2026-08-12T10:30:00.000Z",
};

function expectValidationError(callback, code) {
  assert.throws(
    callback,
    (error) =>
      error instanceof UserPreferencesValidationError && error.code === code,
    `expected ${code}`,
  );
}

assert.equal(DEFAULT_USER_PREFERENCE_LOCALE, "en-US");
for (const locale of ["en-US", "zh-CN"]) {
  assert.equal(isUserPreferenceLocale(locale), true);
  assert.equal(normalizeUserPreferenceLocale(locale), locale);
  assert.deepEqual(normalizeUserPreferencesInput({ locale }), { locale });
}

for (const locale of ["en", "zh", "fr-FR", " en-US ", "", null, undefined]) {
  assert.equal(isUserPreferenceLocale(locale), false);
  expectValidationError(
    () => normalizeUserPreferenceLocale(locale),
    "INVALID_LOCALE",
  );
}

assert.equal(resolveInitialUserPreferenceLocale(undefined), "en-US");
assert.equal(resolveInitialUserPreferenceLocale(null), "en-US");
assert.equal(resolveInitialUserPreferenceLocale("zh-CN"), "zh-CN");
expectValidationError(
  () => resolveInitialUserPreferenceLocale("unsupported"),
  "INVALID_LOCALE",
);
expectValidationError(
  () => normalizeUserPreferencesInput({}),
  "INVALID_LOCALE",
);

const normalizedOnce = normalizeUserPreferencesInput({ locale: "zh-CN" });
assert.deepEqual(normalizeUserPreferencesInput(normalizedOnce), normalizedOnce);

assert.deepEqual(mapUserPreferencesRow(VALID_ROW, USER_ID), {
  userId: USER_ID,
  locale: "en-US",
  createdAt: VALID_ROW.created_at,
  updatedAt: VALID_ROW.updated_at,
});
expectValidationError(
  () => mapUserPreferencesRow({ ...VALID_ROW, locale: "es-ES" }, USER_ID),
  "INVALID_ROW",
);
expectValidationError(
  () => mapUserPreferencesRow(VALID_ROW, OTHER_USER_ID),
  "INVALID_ROW",
);
expectValidationError(
  () => mapUserPreferencesRow({ ...VALID_ROW, user_id: "not-a-uuid" }, "not-a-uuid"),
  "INVALID_ROW",
);
expectValidationError(
  () => mapUserPreferencesRow({ ...VALID_ROW, updated_at: "invalid" }, USER_ID),
  "INVALID_ROW",
);
expectValidationError(
  () => mapUserPreferencesRow(null, USER_ID),
  "INVALID_ROW",
);

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = join(scriptDirectory, "..");
const migrationDirectory = join(repositoryRoot, "supabase", "migrations");
const settingsMigrations = readdirSync(migrationDirectory).filter((file) =>
  /_create_user_preferences\.sql$/.test(file),
);
assert.equal(
  settingsMigrations.length,
  1,
  "expected exactly one user_preferences migration",
);

const migration = readFileSync(
  join(migrationDirectory, settingsMigrations[0]),
  "utf8",
);
assert.match(
  migration,
  /user_id\s+uuid\s+primary key\s+default auth\.uid\(\)\s+references auth\.users\(id\)\s+on delete cascade/i,
);
assert.match(
  migration,
  /constraint user_preferences_locale_check\s+check\s*\(locale in\s*\(\s*'en-US'\s*,\s*'zh-CN'\s*\)\s*\)/i,
);
assert.match(
  migration,
  /create or replace function public\.set_user_preferences_updated_at\(\)[\s\S]*?new\.updated_at\s*=\s*now\(\)/i,
);
assert.match(
  migration,
  /create trigger set_user_preferences_updated_at[\s\S]*?before update on public\.user_preferences[\s\S]*?execute function public\.set_user_preferences_updated_at\(\)/i,
);
assert.match(
  migration,
  /alter table public\.user_preferences enable row level security;/i,
);

for (const operation of ["select", "insert", "update"]) {
  assert.match(
    migration,
    new RegExp(
      `create policy user_preferences_${operation}_own[\\s\\S]*?for ${operation}[\\s\\S]*?to authenticated`,
      "i",
    ),
  );
}
assert.match(
  migration,
  /create policy user_preferences_select_own[\s\S]*?using\s*\(\(select auth\.uid\(\)\)\s*=\s*user_id\)/i,
);
assert.match(
  migration,
  /create policy user_preferences_insert_own[\s\S]*?with check\s*\(\(select auth\.uid\(\)\)\s*=\s*user_id\)/i,
);
assert.match(
  migration,
  /create policy user_preferences_update_own[\s\S]*?using\s*\(\(select auth\.uid\(\)\)\s*=\s*user_id\)[\s\S]*?with check\s*\(\(select auth\.uid\(\)\)\s*=\s*user_id\)/i,
);
assert.doesNotMatch(migration, /for\s+delete|user_preferences_delete/i);
assert.doesNotMatch(migration, /\bto\s+anon\b|\bgrant\b[\s\S]*?\banon\b/i);
assert.doesNotMatch(migration, /create\s+(?:unique\s+)?index/i);

const dataAccess = readFileSync(
  join(repositoryRoot, "lib", "user-preferences-supabase.ts"),
  "utf8",
);
const getFunction = dataAccess.slice(
  dataAccess.indexOf("export async function getUserPreferences"),
  dataAccess.indexOf("export async function upsertUserPreferences"),
);
assert.match(getFunction, /\.eq\("user_id", userId\)[\s\S]*?\.maybeSingle\(\)/);
assert.match(getFunction, /if \(data === null\) return null;/);
assert.doesNotMatch(getFunction, /\.upsert\(/);
assert.match(dataAccess, /\.upsert\([\s\S]*?\{ onConflict: "user_id" \}/);
assert.doesNotMatch(dataAccess, /service[_-]?role|user_metadata/i);

console.log("Settings foundation self-check passed.");

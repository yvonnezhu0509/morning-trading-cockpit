import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { enUS } from "../i18n/dictionaries/en-US.ts";
import { zhCN } from "../i18n/dictionaries/zh-CN.ts";
import {
  getNewsItemIdsForRequest,
  getNewsResultForRequest,
  formatPacificNewsDateTime,
} from "../lib/news/news-list-view.ts";
import {
  validateSignInFields,
  validateSignUpFields,
} from "../lib/auth/validation.ts";

const resultA = {
  items: [{ id: "news-a" }, { id: "news-b" }],
  totalCount: 2,
  page: 1,
  pageSize: 10,
  totalPages: 1,
};
const keyedResultA = { requestKey: "request-a", result: resultA };

assert.equal(getNewsResultForRequest(keyedResultA, "request-a"), resultA);
assert.equal(
  getNewsResultForRequest(keyedResultA, "request-b"),
  undefined,
  "request A results must not render as request B",
);
assert.deepEqual(
  getNewsItemIdsForRequest(keyedResultA, "request-b"),
  [],
  "a failed or unresolved request B must not expose request A batch IDs",
);
assert.deepEqual(getNewsItemIdsForRequest(keyedResultA, "request-a"), ["news-a", "news-b"]);

const publishedAt = "2026-01-15T12:30:00.000Z";
const originalTimeZone = process.env.TZ;
process.env.TZ = "UTC";
const formattedInUtcRuntime = formatPacificNewsDateTime(publishedAt, "en-US");
process.env.TZ = "Asia/Shanghai";
const formattedInShanghaiRuntime = formatPacificNewsDateTime(publishedAt, "en-US");
if (originalTimeZone === undefined) delete process.env.TZ;
else process.env.TZ = originalTimeZone;
assert.equal(formattedInUtcRuntime, formattedInShanghaiRuntime);
assert.match(formattedInUtcRuntime, /Jan 15, 2026/);
assert.match(formattedInUtcRuntime, /4:30 AM/);
assert.match(formattedInUtcRuntime, /PST|GMT-8/);

assert.deepEqual(Object.keys(enUS).sort(), Object.keys(zhCN).sort(), "dictionary keys must align");
assert.equal(enUS["playbook.summary.active"], "Active");
assert.equal(enUS["playbook.summary.inactive"], "Archived");
assert.equal(enUS["playbook.action.archive"], "Archive");
assert.equal(zhCN["nav.playbook"], "交易体系");
assert.equal(zhCN["playbook.summary.active"], "启用");
assert.equal(zhCN["playbook.summary.inactive"], "已停用");
assert.equal(zhCN["playbook.action.archive"], "停用");
for (const [key, value] of Object.entries(enUS)) {
  if (key.startsWith("playbook.")) assert.doesNotMatch(value, /\bInactive\b/);
}
for (const value of Object.values(zhCN)) assert.doesNotMatch(value, /交易手册/);

assert.deepEqual(validateSignInFields("", "valid-password"), { email: "email-required" });
assert.deepEqual(validateSignInFields("not-an-email", "valid-password"), { email: "email-invalid" });
assert.deepEqual(validateSignInFields("user@example.com", ""), { password: "password-required" });
assert.deepEqual(validateSignInFields("user@example.com", "short"), { password: "password-too-short" });
assert.deepEqual(validateSignInFields(" user@example.com ", "valid-password"), {});
assert.deepEqual(validateSignUpFields("user@example.com", "valid-password", ""), {
  confirmPassword: "confirm-password-required",
});
assert.deepEqual(validateSignUpFields("user@example.com", "valid-password", "different-password"), {
  confirmPassword: "password-mismatch",
});
assert.deepEqual(validateSignUpFields("user@example.com", "valid-password", "valid-password"), {});

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const relativePath of [
  "components/today/today-page.tsx",
  "components/news/news-page.tsx",
  "components/premarket/premarket-plan-page.tsx",
  "components/playbook/playbook-page.tsx",
  "components/performance/performance-page.tsx",
  "components/settings/settings-page.tsx",
]) {
  assert.doesNotMatch(
    readFileSync(join(repositoryRoot, relativePath), "utf8"),
    /<\/?main\b/,
    `${relativePath} must rely on AppShell's main landmark`,
  );
}

console.log("V1 polish behavior self-check passed.");

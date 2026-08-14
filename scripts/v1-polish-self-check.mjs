import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { enUS } from "../i18n/dictionaries/en-US.ts";
import { zhCN } from "../i18n/dictionaries/zh-CN.ts";
import {
  RECENT_NEWS_ORDER,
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

function compareRecentNews(left, right) {
  for (const field of [RECENT_NEWS_ORDER.primary, RECENT_NEWS_ORDER.secondary]) {
    if (left[field] === right[field]) continue;
    const comparison = left[field] < right[field] ? -1 : 1;
    return RECENT_NEWS_ORDER.ascending ? comparison : -comparison;
  }
  return 0;
}

const tiedNewsItems = [
  { id: "news-a", published_at: "2026-08-14T14:00:00.000Z" },
  { id: "news-old", published_at: "2026-08-14T13:59:59.000Z" },
  { id: "news-c", published_at: "2026-08-14T14:00:00.000Z" },
  { id: "news-b", published_at: "2026-08-14T14:00:00.000Z" },
];
const orderedNewsIds = tiedNewsItems.toSorted(compareRecentNews).map(({ id }) => id);
const reverseInputNewsIds = tiedNewsItems
  .toReversed()
  .toSorted(compareRecentNews)
  .map(({ id }) => id);
assert.deepEqual(orderedNewsIds, ["news-c", "news-b", "news-a", "news-old"]);
assert.deepEqual(
  reverseInputNewsIds,
  orderedNewsIds,
  "tied published_at rows must have an input-order-independent total order",
);
const firstNewsPage = orderedNewsIds.slice(0, 2);
const secondNewsPage = orderedNewsIds.slice(2, 4);
assert.equal(
  firstNewsPage.some((id) => secondNewsPage.includes(id)),
  false,
  "tied timestamps crossing an offset page boundary must not overlap",
);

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
const recentNewsClientSource = readFileSync(
  join(repositoryRoot, "lib", "news", "news-supabase-client.ts"),
  "utf8",
);
const primaryOrderPosition = recentNewsClientSource.indexOf(
  ".order(RECENT_NEWS_ORDER.primary",
);
const secondaryOrderPosition = recentNewsClientSource.indexOf(
  ".order(RECENT_NEWS_ORDER.secondary",
);
const pageRangePosition = recentNewsClientSource.indexOf(".range(from, to)");
assert.ok(primaryOrderPosition >= 0, "Recent News query must order by published_at");
assert.ok(
  secondaryOrderPosition > primaryOrderPosition,
  "Recent News query must add id as the secondary order",
);
assert.ok(
  pageRangePosition > secondaryOrderPosition,
  "both deterministic order clauses must be applied before offset pagination",
);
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

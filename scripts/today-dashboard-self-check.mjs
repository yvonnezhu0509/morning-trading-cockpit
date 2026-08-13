import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { MARKET_CONTEXT_AUTO_REFRESH_MS } from "../lib/live-quotes/constants.ts";
import {
  getTodayPlanCounts,
  selectTodayAiInsightEvents,
  selectTodayPlanFocusRows,
  selectTodayRecentNews,
  TODAY_AI_INSIGHT_LIMIT,
  TODAY_PLAN_FOCUS_LIMIT,
  TODAY_RECENT_NEWS_LIMIT,
} from "../lib/today/dashboard.ts";

function source(relativePath) {
  return readFileSync(new URL(`../${relativePath}`, import.meta.url), "utf8");
}

function planItem({
  id,
  ticker,
  classification,
  importanceScore,
  triggers = [],
  invalidations = [],
}) {
  return {
    id,
    planId: "plan-1",
    ticker,
    classification,
    direction: "mixed",
    importanceScore,
    catalystSummary: "",
    whatChanged: "",
    bullCase: "",
    bearCase: "",
    triggerConditions: triggers,
    invalidationConditions: invalidations,
    doNotTradeConditions: [],
    aiConfidence: null,
    sourceCount: 0,
    createdAt: "2026-08-13T12:00:00.000Z",
    updatedAt: "2026-08-13T12:00:00.000Z",
  };
}

const plan = {
  items: [
    planItem({ id: "watch-high", ticker: "WATCH", classification: "watch", importanceScore: 100 }),
    planItem({ id: "ignored", ticker: "IGNORE", classification: "ignore", importanceScore: 99 }),
    planItem({
      id: "action-z",
      ticker: "ZZZ",
      classification: "actionable",
      importanceScore: 50,
      triggers: ["first Z trigger", "second Z trigger"],
      invalidations: ["first Z invalidation", "second Z invalidation"],
    }),
    planItem({ id: "event", ticker: "EVENT", classification: "event_risk", importanceScore: 80 }),
    planItem({ id: "action-a", ticker: "AAA", classification: "actionable", importanceScore: 50 }),
    planItem({ id: "watch-mid", ticker: "MID", classification: "watch", importanceScore: 70 }),
    planItem({ id: "watch-low", ticker: "LOW", classification: "watch", importanceScore: 60 }),
  ],
};
const planBefore = structuredClone(plan);
const focusRows = selectTodayPlanFocusRows(plan);

assert.equal(TODAY_PLAN_FOCUS_LIMIT, 4);
assert.deepEqual(
  focusRows.map((row) => row.ticker),
  ["EVENT", "AAA", "ZZZ", "WATCH"],
  "preferred classifications must rank by importance and deterministic ticker order before watch fills",
);
assert.equal(focusRows.some((row) => row.ticker === "IGNORE"), false);
assert.equal(focusRows.length, 4, "Today plan focus must be capped at four rows");
assert.equal(focusRows[2].firstTrigger, "first Z trigger");
assert.equal(focusRows[2].firstInvalidation, "first Z invalidation");
assert.equal(Object.hasOwn(focusRows[2], "triggerConditions"), false);
assert.equal(Object.hasOwn(focusRows[2], "invalidationConditions"), false);
assert.deepEqual(plan, planBefore, "Today plan selection must not mutate persisted plan input");
assert.deepEqual(getTodayPlanCounts(plan), {
  total: 7,
  actionable: 2,
  eventRisk: 1,
});

assert.equal(TODAY_AI_INSIGHT_LIMIT, 3);
const topEvents = Array.from({ length: 5 }, (_, index) => ({
  analysisId: `analysis-${index}`,
}));
assert.deepEqual(
  selectTodayAiInsightEvents(
    { pacificDate: "2026-08-13", topEvents },
    "2026-08-13",
  ),
  topEvents.slice(0, 3),
);
assert.equal(
  selectTodayAiInsightEvents(
    { pacificDate: "2026-08-12", topEvents },
    "2026-08-13",
  ),
  null,
  "wrong-date AI insights must not be exposed as today's insights",
);

assert.equal(TODAY_RECENT_NEWS_LIMIT, 4);
const recentNews = [
  { id: "third", publishedAt: "2026-08-13T14:00:00.000Z" },
  { id: "first", publishedAt: "2026-08-14T06:30:00.000Z" },
  { id: "fifth", publishedAt: "2026-08-13T08:00:00.000Z" },
  { id: "second", publishedAt: "2026-08-13T20:00:00.000Z" },
  { id: "fourth", publishedAt: "2026-08-13T10:00:00.000Z" },
];
const recentBefore = structuredClone(recentNews);
assert.deepEqual(
  selectTodayRecentNews(recentNews).map((item) => item.id),
  ["first", "second", "third", "fourth"],
  "Today recent news must preserve the query contract as newest first and capped at four",
);
assert.deepEqual(recentNews, recentBefore, "recent-news selection must not mutate source input");

const todayRouteSource = source("app/page.tsx");
const todayPageSource = source("components/today/today-page.tsx");
const todayHookSource = source("hooks/use-today-dashboard-data.ts");
const todayMarketSource = source("components/today/today-market-snapshot.tsx");
const todayPlanSource = source("components/today/today-plan-summary.tsx");
const todayInsightsSource = source("components/today/today-ai-news-summary.tsx");
const todayRecentNewsSource = source("components/today/today-recent-news.tsx");
const todayComponentSources = [
  todayPageSource,
  todayMarketSource,
  todayPlanSource,
  todayInsightsSource,
  todayRecentNewsSource,
].join("\n");
assert.match(todayRouteSource, /getPacificDate\(\)/);
assert.match(todayRouteSource, /pacificDate=\{getPacificDate\(\)\}/);
assert.match(todayPageSource, /pacificDate: string/);
assert.match(todayHookSource, /todayDate: string/);
assert.match(todayHookSource, /getPremarketPlan\(todayDate\)/);
assert.match(todayHookSource, /pacificDate: todayDate/);
assert.match(todayHookSource, /selectTodayAiInsightEvents\(insights, todayDate\)/);
assert.doesNotMatch(todayHookSource, /toISOString\(\)\.slice|new Date\(\)\.toISOString/);
assert.doesNotMatch(
  `${todayComponentSources}\n${todayHookSource}`,
  /watchlist\/quotes|TradeJournal|Playbook|\/api\/news\/scan|\/api\/ai\/premarket|\/api\/ai\/news\/analyze/,
);
assert.equal(
  (todayPageSource.match(/useTodayDashboardData\(/g) ?? []).length,
  1,
  "Today must mount the one-shot dashboard composition hook exactly once",
);
assert.equal(
  (todayComponentSources.match(/useTodayDashboardData\(/g) ?? []).length,
  1,
  "compact child sections must receive Today data rather than loading it again",
);
assert.doesNotMatch(todayPageSource, /MarketContextPanel|NewsScanPanel/);
assert.match(todayPageSource, /<TodayMarketSnapshot \/>/);
assert.match(todayPageSource, /<TodayPlanSummary/);
assert.match(todayPageSource, /<TodayAiNewsSummary/);
assert.match(todayPageSource, /<TodayRecentNews/);
assert.ok(
  todayPageSource.indexOf("<TodayMarketSnapshot") <
    todayPageSource.indexOf("<TodayPlanSummary") &&
    todayPageSource.indexOf("<TodayPlanSummary") <
      todayPageSource.indexOf("<TodayAiNewsSummary") &&
    todayPageSource.indexOf("<TodayAiNewsSummary") <
      todayPageSource.indexOf("<TodayRecentNews"),
  "Today compact sections must remain in the approved display order",
);
assert.match(todayPageSource, /href="\/research-inbox"/);
assert.match(todayPageSource, /href="\/premarket-plan"/);
assert.equal(
  (todayPageSource.match(/<Link/g) ?? []).length,
  2,
  "Today header must expose exactly two navigation actions",
);

assert.equal(
  existsSync(new URL("../app/news/page.tsx", import.meta.url)),
  true,
  "dedicated News route must exist before Today stops hosting the full workspace",
);
const newsRouteSource = source("app/news/page.tsx");
const newsPageSource = source("components/news/news-page.tsx");
const newsPanelSource = source("components/news/news-scan-panel.tsx");
const recentNewsWorkspaceSource = source("components/news/recent-news-list.tsx");
const sidebarSource = source("components/sidebar-nav.tsx");
const proxySource = source("lib/supabase/proxy.ts");
assert.match(newsRouteSource, /NewsWorkspace/);
assert.match(newsPageSource, /<NewsScanPanel \/>/);
assert.match(newsPanelSource, /<AiNewsInsights/);
assert.match(newsPanelSource, /<RecentNewsList/);
assert.match(newsPanelSource, /scanNews/);
assert.match(recentNewsWorkspaceSource, /<NewsFilters/);
assert.match(recentNewsWorkspaceSource, /<NewsPagination/);
assert.match(recentNewsWorkspaceSource, /<NewsAiAnalysis/);
assert.match(recentNewsWorkspaceSource, /<NewsAiBatchControls/);
assert.match(sidebarSource, /nav\.news[\s\S]*href: "\/news"/);
assert.match(proxySource, /"\/news"/);

const pageHeaderSource = source("components/page-header.tsx");
assert.doesNotMatch(pageHeaderSource, /actions\??:|today\.|Reanalyze|Add observation/);
assert.match(pageHeaderSource, /action\?: ReactNode/);

assert.equal(MARKET_CONTEXT_AUTO_REFRESH_MS, 20_000);
const marketHookSource = source("hooks/use-market-context-snapshot.ts");
const marketPanelSource = source("components/market-context/market-context-panel.tsx");
assert.match(marketHookSource, /useVisibilityAutoRefresh/);
assert.match(marketHookSource, /MARKET_CONTEXT_AUTO_REFRESH_MS/);
assert.match(marketHookSource, /requestMarketContext/);
assert.match(marketHookSource, /mergeMarketContextSnapshots/);
assert.match(marketHookSource, /controllerRef\.current\?\.abort\(\)/);
assert.match(marketHookSource, /requestIdRef\.current \+= 1/);
assert.equal(
  (marketHookSource.match(/useVisibilityAutoRefresh\(/g) ?? []).length,
  1,
  "one mounted Market Context controller must own one refresh lifecycle",
);
assert.doesNotMatch(marketPanelSource, /useVisibilityAutoRefresh|requestMarketContext/);
assert.match(marketPanelSource, /useMarketContextSnapshot\(\)/);
assert.match(marketPanelSource, /id="market-context"/);
assert.equal(
  (todayMarketSource.match(/useMarketContextSnapshot\(\)/g) ?? []).length,
  1,
  "Today Market Snapshot must mount one shared Market Context controller",
);
assert.doesNotMatch(todayMarketSource, /MarketContextPanel|TradingView|Chart/);
assert.match(todayMarketSource, /MARKET_CONTEXT_GROUPS/);
assert.match(todayMarketSource, /MARKET_CONTEXT_UNIVERSE/);
assert.match(todayMarketSource, /\/premarket-plan#market-context/);

for (const [name, componentSource, limit] of [
  ["plan", todayPlanSource, TODAY_PLAN_FOCUS_LIMIT],
  ["insights", todayInsightsSource, TODAY_AI_INSIGHT_LIMIT],
  ["recent news", todayRecentNewsSource, TODAY_RECENT_NEWS_LIMIT],
]) {
  assert.ok(limit > 0, `${name} limit must remain positive`);
  assert.doesNotMatch(
    componentSource,
    /getPremarketPlan|requestAiNewsInsights|listRecentNewsItems/,
    `${name} compact component must not independently load domain data`,
  );
}

console.log("Today Dashboard composition self-check passed.");

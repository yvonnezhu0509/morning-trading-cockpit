import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  PREMARKET_AI_MAX_FOCUS_STOCKS,
  PREMARKET_AI_PROMPT_VERSION,
} from "../lib/premarket-ai/constants.ts";
import {
  comparePremarketAiNews,
  getPremarketAiTickerEvidence,
  hasSufficientPremarketAiContext,
  selectPremarketAiNewsItems,
  selectPremarketAiResearchItems,
} from "../lib/premarket-ai/context.ts";
import { hasForbiddenPremarketTradingDirective } from "../lib/premarket-ai/directive-guard.ts";
import {
  groundPremarketAiDraft,
  isPremarketAiDraftGrounded,
} from "../lib/premarket-ai/grounding.ts";
import { createPremarketAiInputHash } from "../lib/premarket-ai/input-hash.ts";
import { validatePremarketAiLanguage } from "../lib/premarket-ai/language-validator.ts";
import {
  normalizeMarketContextForPremarketAi,
  unavailablePremarketAiMarketContext,
} from "../lib/premarket-ai/market-context.ts";
import {
  buildPremarketAiInstructions,
  buildPremarketAiInput,
  marketContextPromptValue,
} from "../lib/premarket-ai/prompt.ts";
import {
  isValidPremarketAiPlanDate,
  parsePremarketAiDraftRequest,
} from "../lib/premarket-ai/request.ts";
import { validatePremarketAiDraft } from "../lib/premarket-ai/validator.ts";
import {
  hasPremarketOverviewContent,
  hasPremarketStockContent,
  mapPremarketAiOverviewToInput,
  mapPremarketAiStockToInput,
} from "../lib/premarket-ai/ui-mapping.ts";
import { MARKET_CONTEXT_UNIVERSE } from "../lib/market-context/constants.ts";
import {
  availableMarketContextQuote,
  createMarketContextSnapshot,
  unavailableMarketContextQuote,
} from "../lib/market-context/validation.ts";
import { getPacificDate } from "../lib/pacific-date.ts";

const validDraft = {
  market_regime: {
    label: "mixed",
    confidence_score: 68,
    rationale: "Important events point in different directions, so the evidence remains mixed.",
  },
  executive_summary: "Monitor confirmed catalysts and wait for observable follow-through.",
  focus_themes: [
    {
      theme: "Semiconductor guidance",
      why_it_matters: "Fresh guidance may affect sector expectations before the open.",
      related_tickers: ["NVDA", " nvda ", "OUTSIDE"],
      importance_score: 74,
    },
  ],
  market_risks: [
    {
      risk: "Evidence remains incomplete",
      evidence: "Some inputs are user observations without verified news support.",
      affected_tickers: ["NVDA", "OUTSIDE"],
    },
  ],
  focus_stocks: [
    {
      ticker: "nvda",
      classification: "focus",
      directional_bias: "mixed",
      priority_score: 78,
      catalyst: "A guidance update is the primary catalyst.",
      what_changed: "The company supplied new guidance.",
      bullish_case: "If peers confirm and the update receives follow-through, the bullish scenario gains support.",
      bearish_case: "If peers weaken and the initial reaction fails, the bearish scenario becomes more relevant.",
      confirmation_trigger: "Look for sector confirmation and sustained follow-through.",
      invalidation: "The scenario weakens if the catalyst is not confirmed by peers.",
      do_not_trade_condition: "Stand aside when reactions conflict and breadth remains weak.",
      evidence_summary: "Verified news supports the catalyst; one user observation remains unverified.",
      source_types: ["news", "user_observation", "news"],
      confidence_score: 72,
    },
    {
      ticker: "OUTSIDE",
      classification: "watch",
      directional_bias: "unclear",
      priority_score: 30,
      catalyst: "No grounded catalyst is available.",
      what_changed: "Nothing verified changed.",
      bullish_case: "A bullish scenario needs verified follow-through.",
      bearish_case: "A bearish scenario needs a failed reaction.",
      confirmation_trigger: "Wait for verified news.",
      invalidation: "No scenario is active.",
      do_not_trade_condition: "Avoid acting without evidence.",
      evidence_summary: "The ticker is unsupported.",
      source_types: ["existing_plan"],
      confidence_score: 20,
    },
  ],
  unresolved_questions: ["Does sector breadth confirm the catalyst?"],
  cross_checks: ["Compare the reaction with semiconductor peers."],
};

const validated = validatePremarketAiDraft(validDraft);
assert.equal(validated.ok, true, "a complete draft should pass runtime validation");
const grounded = groundPremarketAiDraft(validated.value, ["NVDA", "AMD"]);
assert.deepEqual(grounded.focus_stocks.map((item) => item.ticker), ["NVDA"]);
assert.deepEqual(grounded.focus_themes[0].related_tickers, ["NVDA"]);
assert.deepEqual(grounded.market_risks[0].affected_tickers, ["NVDA"]);
assert.deepEqual(grounded.focus_stocks[0].source_types, ["news", "user_observation"]);
assert.equal(isPremarketAiDraftGrounded(grounded, ["NVDA", "AMD"]), true);

const mappedOverview = mapPremarketAiOverviewToInput(grounded);
assert.equal(mappedOverview.marketRegime, "mixed");
assert.equal(mappedOverview.marketSummary, grounded.executive_summary);
assert.deepEqual(mappedOverview.focusThemes, ["Semiconductor guidance — Fresh guidance may affect sector expectations before the open."]);
assert.deepEqual(mappedOverview.keyRisks, ["Evidence remains incomplete — Some inputs are user observations without verified news support."]);
assert.equal(hasPremarketOverviewContent(mappedOverview), true);
assert.equal(hasPremarketOverviewContent({ marketRegime: "", marketSummary: "", focusThemes: [], keyRisks: [] }), false);

const mappedStock = mapPremarketAiStockToInput(grounded.focus_stocks[0]);
assert.deepEqual(mappedStock, {
  classification: "actionable",
  direction: "mixed",
  importanceScore: 78,
  catalystSummary: "A guidance update is the primary catalyst.",
  whatChanged: "The company supplied new guidance.",
  bullCase: "If peers confirm and the update receives follow-through, the bullish scenario gains support.",
  bearCase: "If peers weaken and the initial reaction fails, the bearish scenario becomes more relevant.",
  triggerConditions: ["Look for sector confirmation and sustained follow-through."],
  invalidationConditions: ["The scenario weakens if the catalyst is not confirmed by peers."],
  doNotTradeConditions: ["Stand aside when reactions conflict and breadth remains weak."],
});
const emptyPlanItem = {
  id: "item", planId: "plan", ticker: "NVDA", classification: "watch", direction: "unclear", importanceScore: 0,
  catalystSummary: "", whatChanged: "", bullCase: "", bearCase: "", triggerConditions: [], invalidationConditions: [],
  doNotTradeConditions: [], aiConfidence: null, sourceCount: 0, createdAt: "2026-08-11T00:00:00.000Z", updatedAt: "2026-08-11T00:00:00.000Z",
};
assert.equal(hasPremarketStockContent(emptyPlanItem), false, "an untouched stock form should not require overwrite confirmation");
assert.equal(hasPremarketStockContent({ ...emptyPlanItem, bullCase: "User-authored case" }), true, "user plan content must require overwrite confirmation");

assert.equal(isValidPremarketAiPlanDate("2026-08-11"), true);
assert.equal(isValidPremarketAiPlanDate("2026-02-30"), false);
assert.equal(isValidPremarketAiPlanDate("08/11/2026"), false);
assert.deepEqual(
  parsePremarketAiDraftRequest({}, { planDate: "2026-08-11", locale: "en-US" }),
  { planDate: "2026-08-11", locale: "en-US", force: false },
);
assert.throws(
  () => parsePremarketAiDraftRequest({ planDate: "invalid" }, { planDate: "2026-08-11", locale: "en-US" }),
  /INVALID_PREMARKET_AI_REQUEST/,
);
assert.equal(
  getPacificDate(new Date("2026-01-01T07:30:00.000Z")),
  "2025-12-31",
  "the default plan date must use America/Los_Angeles rather than UTC",
);

const news = (overrides = {}) => ({
  analysisId: "analysis-base",
  newsItemId: "news-base",
  originalTitle: "Company update",
  publishedAt: "2026-08-11T10:00:00.000Z",
  sourceName: "Example Wire",
  eventType: "company_guidance",
  summary: "Guidance changed.",
  whatChanged: "New guidance was issued.",
  tradingRelevance: "Expectations may change.",
  direction: "mixed",
  importanceScore: 50,
  confidenceScore: 70,
  timeHorizon: "one_to_three_days",
  novelty: "new_development",
  expectedVolatility: "medium",
  affectedTickers: ["NVDA"],
  needsReview: false,
  ...overrides,
});
const orderedNews = [
  news({ newsItemId: "low", importanceScore: 40, expectedVolatility: "high" }),
  news({ newsItemId: "medium", importanceScore: 60, expectedVolatility: "medium" }),
  news({ newsItemId: "high-vol", importanceScore: 60, expectedVolatility: "high" }),
];
assert.deepEqual(
  [...orderedNews].sort(comparePremarketAiNews).map((item) => item.newsItemId),
  ["high-vol", "medium", "low"],
  "news context ordering must be deterministic",
);
const selectedNews = selectPremarketAiNewsItems({
  items: [
    news({ newsItemId: "important", importanceScore: 70 }),
    news({ newsItemId: "watchlist-development", importanceScore: 20, novelty: "follow_up", affectedTickers: ["NVDA"] }),
    news({ newsItemId: "unrelated-low", importanceScore: 30, novelty: "repeated_background", affectedTickers: [] }),
  ],
  activeTickers: ["NVDA"],
  limit: 50,
  backgroundLimit: 0,
});
assert.deepEqual(selectedNews.map((item) => item.newsItemId), ["important", "watchlist-development"]);
const backgroundFlood = selectPremarketAiNewsItems({
  items: Array.from({ length: 40 }, (_, index) => news({ newsItemId: `background-${index}`, analysisId: `background-${index}`, importanceScore: 10, novelty: "repeated_background", eventType: "market_commentary", affectedTickers: [] })),
  activeTickers: ["NVDA"],
  limit: 50,
  backgroundLimit: 5,
});
assert.equal(backgroundFlood.length, 5, "low-signal background must never flood the prompt");

const research = (overrides = {}) => ({
  id: "research-base", title: "Observation", content: "Unverified observation", itemType: "user_observation",
  tickers: [], sector: "macro-market", direction: "unclear", confidence: 2, sourceName: "", aiQuestion: "Verify this", status: "unreviewed",
  createdAt: "2026-08-11T10:00:00.000Z", ...overrides,
});
assert.deepEqual(
  selectPremarketAiResearchItems({
    items: [research({ id: "unrelated", tickers: ["OUT"] }), research({ id: "macro" }), research({ id: "direct", tickers: ["NVDA"] })],
    activeTickers: ["NVDA"], limit: 30,
  }).map((item) => item.id),
  ["direct", "macro", "unrelated"],
);

const marketAsset = (symbol) => {
  const definition = MARKET_CONTEXT_UNIVERSE.find((item) => item.displaySymbol === symbol);
  assert.ok(definition, `missing Market Context fixture definition for ${symbol}`);
  return definition;
};
const marketFetchedAt = "2026-08-11T12:00:00.000Z";
const marketSnapshot = (asOf, qqqCurrent = 646.25) => createMarketContextSnapshot([
  availableMarketContextQuote(
    marketAsset("SMH"),
    { c: 310, d: 3, dp: 0.977, h: 312, l: 305, o: 306, pc: 307 },
    marketFetchedAt,
  ),
  availableMarketContextQuote(
    marketAsset("IGV"),
    { c: 108, d: 2, dp: 1.887, h: 109, l: 104, o: 105, pc: 106 },
    marketFetchedAt,
  ),
  availableMarketContextQuote(
    marketAsset("QQQ"),
    {
      c: qqqCurrent,
      d: qqqCurrent - 647.5,
      dp: ((qqqCurrent - 647.5) / 647.5) * 100,
      h: 648,
      l: 644,
      o: 647,
      pc: 647.5,
    },
    marketFetchedAt,
  ),
  unavailableMarketContextQuote(marketAsset("VIX"), "provider_error"),
], asOf);
const normalizedMarketContext = normalizeMarketContextForPremarketAi(
  marketSnapshot("2026-08-11T12:00:01.000Z"),
  MARKET_CONTEXT_UNIVERSE,
);
assert.deepEqual(
  normalizedMarketContext.availableAssets.map((item) => item.displaySymbol),
  ["QQQ", "SMH", "IGV"],
  "available assets must follow the fixed Market Context universe order",
);
assert.deepEqual(
  normalizedMarketContext.unavailableAssets.map((item) => item.displaySymbol),
  ["SPX", "NDX", "VIX", "IWM"],
  "missing and failed assets must remain explicit in fixed universe order",
);
const normalizedMarketPromptValue = marketContextPromptValue(normalizedMarketContext);
assert.equal(normalizedMarketPromptValue.available_benchmarks.every((item) => item.status === "available"), true);
assert.deepEqual(normalizedMarketPromptValue.unavailable_benchmarks, ["SPX", "NDX", "VIX", "IWM"]);
assert.doesNotMatch(JSON.stringify(normalizedMarketPromptValue), /provider_error|null/, "prompt data must omit provider errors and null quote fields");

const context = {
  planDate: "2026-08-11",
  locale: "en-US",
  watchlist: [{ ticker: "NVDA", companyName: "NVIDIA", sector: "Semiconductors", priority: "A", notes: "" }],
  existingPlan: null,
  researchItems: [research()],
  newsAnalyses: [news()],
  marketContext: normalizedMarketContext,
};
assert.equal(hasSufficientPremarketAiContext({ ...context, researchItems: [], newsAnalyses: [] }), false, "watchlist alone is insufficient");
assert.equal(hasSufficientPremarketAiContext(context), true);
assert.equal(
  hasSufficientPremarketAiContext({
    ...context,
    existingPlan: null,
    researchItems: [],
    newsAnalyses: [],
    marketContext: normalizedMarketContext,
  }),
  false,
  "Market Context alone must not satisfy the paid AI generation threshold",
);
assert.equal(
  hasSufficientPremarketAiContext({
    ...context,
    marketContext: unavailablePremarketAiMarketContext(MARKET_CONTEXT_UNIVERSE),
  }),
  true,
  "a provider failure must not block otherwise sufficient research context",
);
assert.deepEqual(getPremarketAiTickerEvidence(context), ["NVDA"]);
const contextWithUnevidencedWatchlistTicker = {
  ...context,
  watchlist: [...context.watchlist, { ticker: "AMD", companyName: "AMD", sector: "Semiconductors", priority: "B", notes: "" }],
};
const groundedWithMarketOnlyTicker = groundPremarketAiDraft(
  {
    ...validDraft,
    focus_stocks: [validDraft.focus_stocks[0], { ...validDraft.focus_stocks[0], ticker: "AMD" }],
  },
  ["NVDA", "AMD"],
  getPremarketAiTickerEvidence(contextWithUnevidencedWatchlistTicker),
);
assert.deepEqual(
  groundedWithMarketOnlyTicker.focus_stocks.map((item) => item.ticker),
  ["NVDA"],
  "Market Context must not create an otherwise unsupported focus stock",
);

const tooManyStocks = { ...validDraft, focus_stocks: Array.from({ length: PREMARKET_AI_MAX_FOCUS_STOCKS + 1 }, (_, index) => ({ ...validDraft.focus_stocks[0], ticker: `T${index}` })) };
assert.equal(validatePremarketAiDraft(tooManyStocks).ok, false, "focus stocks must be capped at ten");
assert.equal(validatePremarketAiDraft({ ...validDraft, focus_stocks: [{ ...validDraft.focus_stocks[0], source_types: ["database"] }] }).ok, false, "source_types must use stable enums");
const duplicateGrounding = groundPremarketAiDraft({ ...validDraft, focus_stocks: [validDraft.focus_stocks[0], { ...validDraft.focus_stocks[0], ticker: " NVDA " }] }, ["NVDA"]);
assert.equal(duplicateGrounding.focus_stocks.length, 1, "duplicate focus tickers must be removed");

const chineseDraft = {
  ...grounded,
  market_regime: { ...grounded.market_regime, rationale: "重要事件方向不一，因此当前环境仍然偏混合。" },
  executive_summary: "关注已经确认的催化，并等待可观察的后续验证。",
  focus_themes: grounded.focus_themes.map((item) => ({ ...item, theme: "半导体指引", why_it_matters: "新的公司指引可能影响盘前预期。" })),
  market_risks: grounded.market_risks.map((item) => ({ ...item, risk: "证据仍不完整", evidence: "部分输入只是尚未验证的用户观察。" })),
  focus_stocks: grounded.focus_stocks.map((item) => ({ ...item, catalyst: "新的公司指引是主要催化。", what_changed: "公司发布了新的指引。", bullish_case: "如果同行表现确认且后续反应持续，偏多情景将获得支持。", bearish_case: "如果同行走弱且初始反应失败，偏空情景将更值得关注。", confirmation_trigger: "观察板块确认和持续跟进。", invalidation: "如果同行无法确认，该情景将减弱。", do_not_trade_condition: "如果信号冲突且市场宽度较弱，应保持观望。", evidence_summary: "新闻支持该催化，但用户观察仍未验证。" })),
  unresolved_questions: ["板块宽度是否确认这一催化？"],
  cross_checks: ["对比半导体同行的反应。"],
};
assert.equal(validatePremarketAiLanguage(chineseDraft, "zh-CN"), true);
assert.equal(validatePremarketAiLanguage(grounded, "zh-CN"), false);
assert.equal(validatePremarketAiLanguage(grounded, "en-US"), true);
assert.equal(hasForbiddenPremarketTradingDirective({ ...grounded, executive_summary: "Buy now before the open." }), true);
assert.equal(hasForbiddenPremarketTradingDirective({ ...chineseDraft, executive_summary: "现在买入这只股票。" }), true);
assert.equal(hasForbiddenPremarketTradingDirective({ ...grounded, executive_summary: "Allocate 25% to this position." }), true);
assert.equal(hasForbiddenPremarketTradingDirective({ ...chineseDraft, executive_summary: "建议配置 20% 仓位。" }), true);
assert.equal(hasForbiddenPremarketTradingDirective(grounded), false, "conditional bullish and bearish cases must not be blocked");

const firstHash = createPremarketAiInputHash({ context, model: "gpt-4.1-mini", promptVersion: PREMARKET_AI_PROMPT_VERSION });
const secondHash = createPremarketAiInputHash({ context: structuredClone(context), model: "gpt-4.1-mini", promptVersion: PREMARKET_AI_PROMPT_VERSION });
const changedHash = createPremarketAiInputHash({ context: { ...context, researchItems: [research({ content: "Changed observation" })] }, model: "gpt-4.1-mini", promptVersion: PREMARKET_AI_PROMPT_VERSION });
assert.equal(firstHash, secondHash, "equivalent context must produce a stable hash");
assert.notEqual(firstHash, changedHash, "context changes must change the hash");
const asOfOnlyHash = createPremarketAiInputHash({
  context: {
    ...context,
    marketContext: normalizeMarketContextForPremarketAi(
      marketSnapshot("2026-08-11T12:05:00.000Z"),
      MARKET_CONTEXT_UNIVERSE,
    ),
  },
  model: "gpt-4.1-mini",
  promptVersion: PREMARKET_AI_PROMPT_VERSION,
});
const changedQuoteHash = createPremarketAiInputHash({
  context: {
    ...context,
    marketContext: normalizeMarketContextForPremarketAi(
      marketSnapshot("2026-08-11T12:05:00.000Z", 650),
      MARKET_CONTEXT_UNIVERSE,
    ),
  },
  model: "gpt-4.1-mini",
  promptVersion: PREMARKET_AI_PROMPT_VERSION,
});
assert.equal(firstHash, asOfOnlyHash, "a request-level Market Context asOf change alone must not invalidate the hash");
assert.notEqual(firstHash, changedQuoteHash, "a real Market Context quote change must invalidate the hash");

const prompt = buildPremarketAiInstructions("en-US") + buildPremarketAiInput(context);
assert.match(prompt, /ACTIVE_WATCHLIST[\s\S]*CURRENT_MARKET_CONTEXT[\s\S]*VERIFIED_NEWS[\s\S]*USER_OBSERVATIONS[\s\S]*EXISTING_USER_PLAN/);
assert.match(prompt, /VERIFIED NEWS[\s\S]*USER OBSERVATIONS[\s\S]*not verified fact/i);
assert.match(prompt, /EXISTING USER PLAN[\s\S]*not a fact source/i);
assert.match(prompt, /conditional scenario[\s\S]*Never say buy now/i);
assert.match(prompt, /SPX is the S&P 500 index/i);
assert.match(prompt, /QQQ[\s\S]*never be described as NDX values/i);
assert.match(prompt, /software = software-sector benchmark/i);
assert.match(prompt, /IGV is a software-sector ETF/i);
assert.match(prompt, /"role": "software"/, "the prompt must carry the software benchmark role");
assert.match(prompt, /Never infer a VIX value or direction from another asset/i);
assert.match(prompt, /current snapshot[\s\S]*not a historical series/i);
assert.match(prompt, /sustained rise[\s\S]*confirmed trend[\s\S]*all-day strength/i);
assert.match(prompt, /futures curve[\s\S]*advance\/decline breadth[\s\S]*options skew[\s\S]*Treasury yields[\s\S]*volume profile[\s\S]*support\/resistance/i);
assert.match(prompt, /Every focus stock requires ticker-specific evidence[\s\S]*Market Context[\s\S]*must never create a focus stock by itself/i);
assert.match(prompt, /Prefer mixed when evidence conflicts[\s\S]*Prefer unclear when important benchmarks are broadly unavailable/i);
assert.match(prompt, /"role": "growth_tech"/, "the prompt must carry explicit benchmark roles");
const unavailableMarketPrompt = buildPremarketAiInput({
  ...context,
  marketContext: unavailablePremarketAiMarketContext(MARKET_CONTEXT_UNIVERSE),
});
assert.match(unavailableMarketPrompt, /MARKET CONTEXT UNAVAILABLE/);
assert.doesNotMatch(unavailableMarketPrompt, /"current"|"changePercent"|provider_error/);
assert.equal(PREMARKET_AI_PROMPT_VERSION, "premarket-draft-v2");
for (const forbiddenField of ["buy_score", "trade_now", "position_size"]) {
  assert.equal(Object.hasOwn(grounded, forbiddenField), false);
}
const serviceSource = readFileSync(new URL("../lib/premarket-ai/service.ts", import.meta.url), "utf8");
assert.match(serviceSource, /hasSufficientPremarketAiContext[\s\S]*PREMARKET_AI_INSUFFICIENT_CONTEXT[\s\S]*generatePremarketAiDraft/);
assert.match(serviceSource, /marketContextAssetsAvailable[\s\S]*marketContextAssetsUnavailable/);
const contextSource = readFileSync(new URL("../lib/premarket-ai/context-supabase.ts", import.meta.url), "utf8");
assert.match(contextSource, /getMarketContextSnapshot[\s\S]*normalizeMarketContextForPremarketAi/);
assert.match(contextSource, /catch[\s\S]*unavailablePremarketAiMarketContext/);
assert.doesNotMatch(contextSource, /fetch\([\s\S]*api\/market-context/, "server composition must not self-call the Market Context route");
const clientSource = readFileSync(new URL("../lib/premarket-ai/client.ts", import.meta.url), "utf8");
assert.match(clientSource, /planDate:\s*input\.planDate[\s\S]*locale:\s*input\.locale[\s\S]*force:\s*input\.force/);
assert.doesNotMatch(clientSource, /title:\s*input\.|summary:\s*input\.|ticker:\s*input\./, "the client must never send news or plan content to the draft API");
const schemaSource = readFileSync(new URL("../lib/premarket-ai/schema.ts", import.meta.url), "utf8");
assert.doesNotMatch(schemaSource, /market_context/, "Market Context must not be added to source_types");
const uiSource = readFileSync(new URL("../components/premarket/premarket-ai-draft.tsx", import.meta.url), "utf8");
assert.match(uiSource, /AbortController[\s\S]*requestIdRef/);
assert.match(uiSource, /onClick=\{\(\) => void generate\(hasDraft\)\}/, "draft generation must remain a manual action");
assert.match(uiSource, /disabled=\{isGenerating\}/, "concurrent generate and regenerate requests must be disabled");

console.log("Premarket AI pure-function self-check passed.");

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { enUS } from "../i18n/dictionaries/en-US.ts";
import { zhCN } from "../i18n/dictionaries/zh-CN.ts";
import { createAiNewsInputHash } from "../lib/ai-news-analysis/input-hash.ts";
import {
  AI_NEWS_BATCH_CONCURRENCY,
  AI_NEWS_EVENT_TYPES,
  MAX_AI_NEWS_BATCH_SIZE,
  NEWS_ANALYSIS_PROMPT_VERSION,
} from "../lib/ai-news-analysis/constants.ts";
import {
  AiNewsBatchValidationError,
  getAiNewsBatchRunStatus,
  normalizeAiNewsBatchIds,
  restoreBatchResultOrder,
  runAiNewsWorkerPool,
} from "../lib/ai-news-analysis/batch.ts";
import {
  applyNewsAiBatchResult,
  canAnalyzeNewsPage,
  formatNewsAiBatchSummary,
  formatNewsAiBatchTokens,
  indexNewsAiBatchResults,
  isCurrentNewsAiBatchResponse,
} from "../lib/ai-news-analysis/batch-ui.ts";
import {
  extractExplicitTickerSymbols,
  groundAffectedTickers,
  hasCandidateTickerLeakage,
  normalizeCompanyNameForMatching,
} from "../lib/ai-news-analysis/grounding.ts";
import { validateAnalysisLanguage } from "../lib/ai-news-analysis/language-validator.ts";
import {
  formatAffectedTickersEmpty,
  formatAiNewsDirection,
  formatAiNewsEventType,
  formatAiNewsNovelty,
  formatAiNewsScore,
  formatAiNewsTimeHorizon,
  formatAiNewsVolatility,
  formatAnalysisCacheStatus,
  formatAnalysisLocale,
} from "../lib/ai-news-analysis/ui-formatters.ts";
import {
  normalizeTickerSymbols,
  validateAiNewsAnalysisOutput,
} from "../lib/ai-news-analysis/validator.ts";

const validOutput = {
  event_type: "company_guidance",
  summary: "The company updated its quarterly outlook.",
  what_changed: "Guidance changed from the prior outlook.",
  trading_relevance: "The update may affect premarket expectations.",
  direction: "mixed",
  importance_score: 72,
  confidence_score: 80,
  time_horizon: "one_to_three_days",
  novelty: "new_development",
  expected_volatility: "medium",
  affected_tickers: ["mu", " MU ", "WDC"],
  facts: ["Guidance was updated."],
  inferences: ["Expectations may reset."],
  risks: ["The supplied summary lacks detailed figures."],
  needs_review: false,
};

const validResult = validateAiNewsAnalysisOutput(validOutput);
assert.equal(validResult.ok, true, "validator should accept a valid structured result");
assert.deepEqual(
  validResult.ok ? validResult.value.affected_tickers : [],
  ["MU", "WDC"],
  "validator should normalize and deduplicate tickers",
);

assert.equal(
  validateAiNewsAnalysisOutput({ ...validOutput, direction: "positive" }).ok,
  false,
  "validator should reject an invalid enum",
);
assert.equal(
  validateAiNewsAnalysisOutput({ ...validOutput, importance_score: 72.5 }).ok,
  false,
  "validator should reject a non-integer score",
);
assert.equal(
  validateAiNewsAnalysisOutput({ ...validOutput, facts: ["fact", 3] }).ok,
  false,
  "validator should reject non-string array items",
);
assert.deepEqual(
  normalizeTickerSymbols([" mu ", "MU", "wdc", "bad ticker", ""]),
  ["MU", "WDC"],
  "ticker normalization should trim, uppercase, filter, and deduplicate",
);

const batchUuid = (value) =>
  `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;
const tenBatchIds = Array.from({ length: 10 }, (_, index) => batchUuid(index + 1));
assert.deepEqual(
  normalizeAiNewsBatchIds(
    [tenBatchIds[0], ` ${tenBatchIds[1]} `, tenBatchIds[0].toUpperCase(), ""],
    MAX_AI_NEWS_BATCH_SIZE,
  ),
  tenBatchIds.slice(0, 2),
  "batch IDs should trim, remove blanks, and deduplicate in first-seen order",
);
assert.throws(
  () => normalizeAiNewsBatchIds([], MAX_AI_NEWS_BATCH_SIZE),
  (error) =>
    error instanceof AiNewsBatchValidationError &&
    error.code === "INVALID_AI_BATCH_REQUEST",
  "an empty batch should be rejected",
);
assert.throws(
  () =>
    normalizeAiNewsBatchIds(
      [...tenBatchIds, batchUuid(11)],
      MAX_AI_NEWS_BATCH_SIZE,
    ),
  (error) =>
    error instanceof AiNewsBatchValidationError && error.code === "AI_BATCH_TOO_LARGE",
  "eleven unique IDs should exceed the batch limit",
);
assert.throws(
  () => normalizeAiNewsBatchIds(["not-a-uuid"], MAX_AI_NEWS_BATCH_SIZE),
  (error) =>
    error instanceof AiNewsBatchValidationError &&
    error.code === "INVALID_AI_BATCH_REQUEST",
  "an invalid UUID should be rejected",
);
assert.deepEqual(
  normalizeAiNewsBatchIds(tenBatchIds, MAX_AI_NEWS_BATCH_SIZE),
  tenBatchIds,
  "ten valid unique IDs should be accepted",
);
assert.equal(
  getAiNewsBatchRunStatus({
    requestedCount: 10,
    succeededCount: 10,
    skippedCount: 0,
    failedCount: 0,
  }),
  "succeeded",
);
assert.equal(
  getAiNewsBatchRunStatus({
    requestedCount: 10,
    succeededCount: 8,
    skippedCount: 2,
    failedCount: 0,
  }),
  "succeeded",
);
assert.equal(
  getAiNewsBatchRunStatus({
    requestedCount: 10,
    succeededCount: 7,
    skippedCount: 2,
    failedCount: 1,
  }),
  "partially_succeeded",
);
assert.equal(
  getAiNewsBatchRunStatus({
    requestedCount: 10,
    succeededCount: 0,
    skippedCount: 0,
    failedCount: 10,
  }),
  "failed",
);
assert.throws(
  () =>
    getAiNewsBatchRunStatus({
      requestedCount: 10,
      succeededCount: 7,
      skippedCount: 1,
      failedCount: 1,
    }),
  /Invalid AI news batch counts/,
  "completed counts must equal requested count",
);
assert.deepEqual(
  restoreBatchResultOrder(3, [
    { inputIndex: 2, value: "third" },
    { inputIndex: 0, value: "first" },
    { inputIndex: 1, value: "second" },
  ]),
  ["first", "second", "third"],
  "batch results should be restored to request order",
);
assert.equal(MAX_AI_NEWS_BATCH_SIZE, 10, "batch size must remain capped at ten");
assert.equal(AI_NEWS_BATCH_CONCURRENCY, 2, "AI concurrency must remain capped at two");

let activeWorkers = 0;
let maximumActiveWorkers = 0;
const workerPoolResult = await runAiNewsWorkerPool(
  [0, 1, 2, 3, 4, 5],
  async (value) => {
    activeWorkers += 1;
    maximumActiveWorkers = Math.max(maximumActiveWorkers, activeWorkers);
    await new Promise((resolve) => setTimeout(resolve, 2));
    activeWorkers -= 1;
    return value * 2;
  },
  { concurrency: AI_NEWS_BATCH_CONCURRENCY },
);
assert.equal(maximumActiveWorkers, 2, "the worker pool must never exceed concurrency two");
assert.deepEqual(workerPoolResult, [0, 2, 4, 6, 8, 10]);
assert.equal(
  canAnalyzeNewsPage(10, MAX_AI_NEWS_BATCH_SIZE),
  true,
  "a page with ten items should allow batch analysis",
);
assert.equal(
  canAnalyzeNewsPage(11, MAX_AI_NEWS_BATCH_SIZE),
  false,
  "a page with more than ten items should block batch analysis",
);
assert.equal(
  canAnalyzeNewsPage(7, MAX_AI_NEWS_BATCH_SIZE),
  true,
  "a seven-item final page should allow batch analysis even when page size is larger",
);

const existingCardResponse = {
  cached: false,
  analysis: {
    id: "analysis-existing",
    analysisLocale: "en-US",
    ...validOutput,
    affected_tickers: ["MU", "WDC"],
  },
};
const newCardResponse = {
  ...existingCardResponse,
  analysis: { ...existingCardResponse.analysis, id: "analysis-new" },
};
const cachedCardResponse = {
  ...existingCardResponse,
  cached: true,
  analysis: { ...existingCardResponse.analysis, id: "analysis-cached" },
};
const uiBatchResults = [
  {
    newsItemId: tenBatchIds[0],
    status: "succeeded",
    response: newCardResponse,
  },
  {
    newsItemId: tenBatchIds[1],
    status: "cached",
    response: cachedCardResponse,
  },
  {
    newsItemId: tenBatchIds[2],
    status: "failed",
    errorCode: "AI_ANALYSIS_FAILED",
  },
];
const indexedUiBatchResults = indexNewsAiBatchResults(uiBatchResults, 12);
assert.equal(
  indexedUiBatchResults[tenBatchIds[0]].result.status,
  "succeeded",
  "batch results should map to cards by news item ID",
);
assert.equal(
  applyNewsAiBatchResult(existingCardResponse, uiBatchResults[0]).analysis.id,
  "analysis-new",
  "a succeeded batch item should inject the newly analyzed result",
);
assert.equal(
  formatAnalysisCacheStatus(
    applyNewsAiBatchResult(existingCardResponse, uiBatchResults[0]).cached,
    enUS,
  ),
  "Newly analyzed",
  "a succeeded batch item should render the newly analyzed status",
);
assert.equal(
  formatAnalysisCacheStatus(
    applyNewsAiBatchResult(existingCardResponse, uiBatchResults[1]).cached,
    enUS,
  ),
  "Cached result",
  "a cached batch item should render the cached status",
);
assert.equal(
  applyNewsAiBatchResult(existingCardResponse, uiBatchResults[2]),
  existingCardResponse,
  "a failed batch item must preserve the card's existing analysis",
);

const uiBatchSummary = {
  requestedCount: 10,
  succeededCount: 6,
  skippedCount: 4,
  failedCount: 0,
  inputTokens: 12_340,
  outputTokens: 2_140,
};
assert.equal(
  formatNewsAiBatchSummary(enUS["news.ai.batch.summary"], uiBatchSummary, "en-US"),
  "10 requested · 6 analyzed · 4 cached · 0 failed",
  "English batch counts should use the localized compact format",
);
assert.equal(
  formatNewsAiBatchSummary(zhCN["news.ai.batch.summary"], uiBatchSummary, "zh-CN"),
  "请求 10 条 · 新分析 6 条 · 缓存 4 条 · 失败 0 条",
  "Chinese batch counts should use the localized compact format",
);
assert.equal(
  formatNewsAiBatchTokens(enUS["news.ai.batch.tokens"], uiBatchSummary, "en-US"),
  "Tokens: 12,340 in / 2,140 out",
  "English token counts should be grouped and localized",
);
assert.equal(
  formatNewsAiBatchTokens(zhCN["news.ai.batch.tokens"], uiBatchSummary, "zh-CN"),
  "Token：输入 12,340 / 输出 2,140",
  "Chinese token counts should be grouped and localized",
);
assert.equal(
  isCurrentNewsAiBatchResponse({
    requestId: 4,
    currentRequestId: 4,
    pageIdentity: "page-2",
    currentPageIdentity: "page-2",
  }),
  true,
  "the active request for the active page should be accepted",
);
assert.equal(
  isCurrentNewsAiBatchResponse({
    requestId: 3,
    currentRequestId: 4,
    pageIdentity: "page-2",
    currentPageIdentity: "page-2",
  }),
  false,
  "a stale request ID must not update the current page",
);
assert.equal(
  isCurrentNewsAiBatchResponse({
    requestId: 4,
    currentRequestId: 4,
    pageIdentity: "page-1",
    currentPageIdentity: "page-2",
  }),
  false,
  "a response from a previous page must not update the current page",
);
assert.deepEqual(
  groundAffectedTickers({
    title: "Applied Optoelectronics (AAOI) rose 17%",
    summary: "",
    candidateTickers: [],
    tickerCompanyNames: [],
  }),
  ["AAOI"],
  "an explicit parenthesized ticker must ground without candidate metadata",
);
assert.deepEqual(
  groundAffectedTickers({
    title: "Coherent (COHR) and Lumentum (LITE) gained",
    summary: "",
    candidateTickers: [],
    tickerCompanyNames: [],
  }),
  ["COHR", "LITE"],
  "multiple explicit symbols must retain their first-appearance order",
);
assert.deepEqual(
  groundAffectedTickers({
    title: "$NVDA rose after earnings",
    summary: "",
    candidateTickers: [],
    tickerCompanyNames: [],
  }),
  ["NVDA"],
  "a dollar-prefixed ticker must ground without candidate metadata",
);
assert.deepEqual(
  groundAffectedTickers({
    title: "NASDAQ: AMD gained",
    summary: "NYSE: IBM was unchanged.",
    candidateTickers: [],
    tickerCompanyNames: [],
  }),
  ["AMD", "IBM"],
  "exchange-prefixed tickers must be grounded and ordered",
);
assert.deepEqual(
  extractExplicitTickerSymbols("AI ETF CEO SEC GDP CPI IPO US USA USD ADR EPS Q1 Q2 Q3 Q4"),
  [],
  "the explicit denylist must reject common uppercase financial terms",
);
assert.deepEqual(
  groundAffectedTickers({
    title: "the U.S. government announced a policy",
    summary: "",
    candidateTickers: ["U", "S"],
    tickerCompanyNames: [],
  }),
  [],
  "a dotted abbreviation must not become single-letter candidate tickers",
);
assert.deepEqual(
  extractExplicitTickerSymbols("U.S.-based optical suppliers and the U.K. market"),
  [],
  "dotted abbreviations must not be split into bare single-letter tickers",
);
assert.deepEqual(
  extractExplicitTickerSymbols("E.U. A.I. U.S. SEC U.S. AI policy"),
  [],
  "dotted abbreviations and denied financial terms must remain excluded",
);
assert.deepEqual(
  extractExplicitTickerSymbols(
    "Applied Optoelectronics (NASDAQ:AAOI), Coherent (NYSE:COHR), and Lumentum (NASDAQ:LITE)",
  ),
  ["AAOI", "COHR", "LITE"],
  "exchange-prefixed symbols inside parentheses must remain grounded",
);
assert.deepEqual(
  extractExplicitTickerSymbols("$U rose 5%; (F) gained; NYSE: F rose again; NASDAQ: U held"),
  ["U", "F"],
  "single-letter tickers require a dollar sign, parentheses, or exchange prefix",
);
assert.deepEqual(
  groundAffectedTickers({
    title: "Class A shares and Series B funding",
    summary: "Q1 GDP, S&P 500, R&D, and M&A were also discussed.",
    candidateTickers: ["A", "B"],
    tickerCompanyNames: [
      { ticker: "A", companyName: "Class A" },
      { ticker: "B", companyName: "Series B" },
    ],
  }),
  [],
  "ordinary single letters and common market abbreviations must not ground",
);
assert.deepEqual(
  groundAffectedTickers({
    title: "Optical suppliers rise on a policy report",
    summary:
      "Applied Optoelectronics (AAOI), Coherent (COHR), and Lumentum (LITE) gained as the U.S. government is drafting a ban.",
    candidateTickers: [],
    tickerCompanyNames: [],
  }),
  ["AAOI", "COHR", "LITE"],
  "the full test news must exclude U.S. while retaining its explicit company tickers",
);
assert.deepEqual(
  groundAffectedTickers({
    title: "The Smartest Growth ETF to Buy Right Now -- and It's Up 50% in 2026",
    summary: "Semiconductor stocks are 20% off of their highs. That might not be a bad thing.",
    candidateTickers: ["GOOGL", "META", "NVDA"],
    tickerCompanyNames: [
      { ticker: "GOOGL", companyName: "Alphabet Inc. Class A" },
      { ticker: "META", companyName: "Meta Platforms, Inc." },
      { ticker: "NVDA", companyName: "NVIDIA Corporation" },
    ],
  }),
  [],
  "unsupported GOOGL, META, and NVDA metadata must ground to an empty array",
);
assert.deepEqual(
  groundAffectedTickers({
    title: "NVIDIA introduces a new data-center product",
    summary: "The launch was announced before the market open.",
    candidateTickers: ["NVDA", "META"],
    tickerCompanyNames: [
      { ticker: "NVDA", companyName: "NVIDIA Corporation" },
      { ticker: "META", companyName: "Meta Platforms, Inc." },
    ],
  }),
  ["NVDA"],
  "an explicit normalized company name should retain its ticker",
);
assert.deepEqual(
  groundAffectedTickers({
    title: "NVDA announces an updated outlook",
    summary: "The company disclosed the change today.",
    candidateTickers: ["NVDA"],
    tickerCompanyNames: [],
  }),
  ["NVDA"],
  "an independent ticker token should retain the ticker",
);
assert.deepEqual(
  groundAffectedTickers({
    title: "Metadata tooling expands for developers",
    summary: "The product supports additional formats.",
    candidateTickers: ["META"],
    tickerCompanyNames: [{ ticker: "META", companyName: "Meta Platforms, Inc." }],
  }),
  [],
  "ticker characters inside an ordinary word must not match",
);
[
  "NVIDIA Inc.",
  "NVIDIA Incorporated",
  "NVIDIA Corp.",
  "NVIDIA Corporation",
  "NVIDIA Ltd.",
  "NVIDIA Limited",
  "NVIDIA PLC",
  "NVIDIA Corporation Class A",
  "NVIDIA Inc. Class B",
].forEach((companyName) => {
  assert.equal(
    normalizeCompanyNameForMatching(companyName),
    "nvidia",
    `common suffixes should be removed from ${companyName}`,
  );
});

const validChineseOutput = {
  ...validOutput,
  summary: "公司更新了季度业绩指引。",
  what_changed: "公司正式调整了此前发布的季度展望。",
  trading_relevance: "这项变化可能影响盘前预期和短期交易准备。",
  facts: ["公司在摘要中明确表示已更新指引。"],
  inferences: ["市场预期可能因此重新调整。"],
  risks: ["目前只有标题和简短摘要，缺少具体数字。"],
};
assert.equal(
  validateAnalysisLanguage(validChineseOutput, "zh-CN"),
  true,
  "a Simplified Chinese result should pass zh-CN language validation",
);
assert.equal(
  validateAnalysisLanguage(validOutput, "zh-CN"),
  false,
  "an English result should fail zh-CN language validation",
);
assert.equal(
  validateAnalysisLanguage(validOutput, "en-US"),
  true,
  "an English result should pass en-US language validation",
);
assert.equal(
  hasCandidateTickerLeakage({
    output: {
      ...validOutput,
      summary: "The mention of GOOGL, META, and NVDA suggests broad sector exposure.",
    },
    candidateTickers: ["GOOGL", "META", "NVDA"],
    groundedTickers: [],
    tickerCompanyNames: [],
  }),
  true,
  "unsupported candidate ticker mentions in free text should be detected",
);

const promptSource = readFileSync(
  new URL("../lib/ai-news-analysis/prompt.ts", import.meta.url),
  "utf8",
);
const schemaSource = readFileSync(
  new URL("../lib/ai-news-analysis/schema.ts", import.meta.url),
  "utf8",
);
assert.equal(
  NEWS_ANALYSIS_PROMPT_VERSION,
  "news-analysis-v5",
  "prompt version must invalidate v4 cache entries",
);
assert.match(
  promptSource,
  /candidate association labels[\s\S]*Never include a ticker[\s\S]*solely because it appears in input metadata/i,
  "prompt must treat ticker metadata as candidates rather than confirmed affected assets",
);
assert.match(
  promptSource,
  /must not appear in summary, facts, inferences, risks, what_changed, or trading_relevance[\s\S]*The mention of GOOGL, META, and NVDA suggests/i,
  "prompt must forbid candidate ticker leakage into every free-text field",
);
assert.match(
  promptSource,
  /For zh-CN[\s\S]*must be written in Simplified Chinese[\s\S]*For en-US[\s\S]*must be written in English/i,
  "prompt must specify locale for all free-text fields",
);
assert.match(
  promptSource,
  /Source name, publication time, source URL, candidate ticker metadata[\s\S]*must never appear in facts/i,
  "prompt must exclude source, date, URL, and ticker metadata from facts",
);
assert.match(
  promptSource,
  /opinion, listicles, ETF recommendations[\s\S]*not sufficient for bullish/i,
  "prompt must not turn opinion or listicle recommendations into bullish direction",
);
assert.match(
  promptSource,
  /score importance and confidence independently[\s\S]*Low importance must not automatically cause low confidence/i,
  "prompt must keep importance and confidence as independent scoring dimensions",
);
assert.ok(
  [
    "company_earnings",
    "company_guidance",
    "market_commentary",
    "etf_or_stock_recommendation",
    "promotional_content",
    "unclear",
  ].every((eventType) => AI_NEWS_EVENT_TYPES.includes(eventType)),
  "standard event_type labels must be registered",
);
assert.match(
  schemaSource,
  /Candidate input ticker metadata must not be mechanically copied/i,
  "schema descriptions must reinforce candidate ticker handling",
);
assert.match(
  schemaSource,
  /Low importance does not imply low confidence/i,
  "schema descriptions must distinguish importance from confidence",
);

const hashInput = {
  title: "Memory maker updates guidance",
  summary: "A concise database summary.",
  sourceName: "Example Wire",
  sourceUrl: "https://example.com/news/1",
  publishedAt: "2026-08-05T01:00:00.000Z",
  tickers: ["MU", "WDC"],
  tickerCompanyNames: [
    { ticker: "MU", companyName: "Micron Technology, Inc." },
    { ticker: "WDC", companyName: "Western Digital Corporation" },
  ],
  category: "company",
  model: "gpt-4.1-mini",
  promptVersion: NEWS_ANALYSIS_PROMPT_VERSION,
  analysisLocale: "en-US",
};
const firstHash = createAiNewsInputHash(hashInput);
const secondHash = createAiNewsInputHash({ ...hashInput, tickers: ["WDC", "MU"] });
const changedHash = createAiNewsInputHash({ ...hashInput, summary: "Changed summary." });
assert.equal(firstHash, secondHash, "hash should be stable for equivalent ticker ordering");
assert.notEqual(firstHash, changedHash, "hash should change when model input changes");

assert.equal(formatAiNewsDirection("bullish", enUS), "Bullish");
assert.equal(formatAiNewsDirection("bullish", zhCN), "看多");
assert.equal(formatAiNewsTimeHorizon("one_to_three_days", enUS), "1–3 days");
assert.equal(formatAiNewsTimeHorizon("one_to_three_days", zhCN), "1–3 天");
assert.equal(formatAiNewsNovelty("repeated_background", enUS), "Repeated background");
assert.equal(formatAiNewsNovelty("repeated_background", zhCN), "重复背景");
assert.equal(formatAiNewsVolatility("low", enUS), "Low");
assert.equal(formatAiNewsVolatility("low", zhCN), "低");
assert.equal(formatAiNewsEventType("company_guidance", enUS), "Company guidance");
assert.equal(formatAiNewsEventType("company_guidance", zhCN), "公司指引");
assert.equal(
  formatAiNewsEventType("custom_provider_event", enUS),
  "custom provider event",
  "unknown event types should use an underscore-safe fallback",
);
assert.equal(formatAffectedTickersEmpty(enUS), "No directly grounded tickers");
assert.equal(formatAffectedTickersEmpty(zhCN), "未识别到有直接文本依据的股票");
assert.equal(formatAiNewsScore(70), "70 / 100");
assert.equal(formatAnalysisCacheStatus(true, enUS), "Cached result");
assert.equal(formatAnalysisCacheStatus(false, enUS), "Newly analyzed");
assert.equal(formatAnalysisCacheStatus(true, zhCN), "已缓存结果");
assert.equal(formatAnalysisCacheStatus(false, zhCN), "本次新分析");
assert.equal(formatAnalysisLocale("en-US"), "English");
assert.equal(formatAnalysisLocale("zh-CN"), "简体中文");

console.log("AI news analysis pure-function self-check passed.");

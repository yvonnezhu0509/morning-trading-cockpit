import type { AiNewsExpectedVolatility, AiNewsNovelty } from "@/types/ai-news-analysis";
import type { PremarketClassification, PremarketDirection, PremarketPlanStatus } from "@/types/premarket-plan";
import type { ResearchConfidence, ResearchDirection, ResearchItemDatabaseType, ResearchSector, ResearchStatus } from "@/types/research";
import type { WatchlistPriority, WatchlistSector } from "@/types/watchlist";
import type { MarketContextAssetType, MarketContextRole } from "@/types/market-context";

export type PremarketAiLocale = "en-US" | "zh-CN";
export type PremarketAiMarketRegimeLabel = "risk_on" | "risk_off" | "mixed" | "event_driven" | "unclear";
export type PremarketAiFocusClassification = "focus" | "watch" | "background";
export type PremarketAiSourceType = "news" | "user_observation" | "existing_plan";

export type PremarketAiDraft = {
  market_regime: {
    label: PremarketAiMarketRegimeLabel;
    confidence_score: number;
    rationale: string;
  };
  executive_summary: string;
  focus_themes: Array<{
    theme: string;
    why_it_matters: string;
    related_tickers: string[];
    importance_score: number;
  }>;
  market_risks: Array<{
    risk: string;
    evidence: string;
    affected_tickers: string[];
  }>;
  focus_stocks: Array<{
    ticker: string;
    classification: PremarketAiFocusClassification;
    directional_bias: PremarketDirection;
    priority_score: number;
    catalyst: string;
    what_changed: string;
    bullish_case: string;
    bearish_case: string;
    confirmation_trigger: string;
    invalidation: string;
    do_not_trade_condition: string;
    evidence_summary: string;
    source_types: PremarketAiSourceType[];
    confidence_score: number;
  }>;
  unresolved_questions: string[];
  cross_checks: string[];
};

export type PremarketAiWatchlistContextItem = {
  ticker: string;
  companyName: string;
  sector: WatchlistSector;
  priority: WatchlistPriority;
  notes: string;
};

export type PremarketAiExistingPlanItem = {
  ticker: string;
  classification: PremarketClassification;
  direction: PremarketDirection;
  importanceScore: number;
  catalystSummary: string;
  whatChanged: string;
  bullCase: string;
  bearCase: string;
  triggerConditions: string[];
  invalidationConditions: string[];
  doNotTradeConditions: string[];
};

export type PremarketAiExistingPlan = {
  status: PremarketPlanStatus;
  marketRegime: string;
  marketSummary: string;
  focusThemes: string[];
  keyRisks: string[];
  items: PremarketAiExistingPlanItem[];
};

export type PremarketAiResearchContextItem = {
  id: string;
  title: string;
  content: string;
  itemType: ResearchItemDatabaseType;
  tickers: string[];
  sector: ResearchSector;
  direction: ResearchDirection;
  confidence: ResearchConfidence;
  sourceName: string;
  aiQuestion: string;
  status: ResearchStatus;
  createdAt: string;
};

export type PremarketAiNewsContextItem = {
  analysisId: string;
  newsItemId: string;
  originalTitle: string;
  publishedAt: string;
  sourceName: string;
  eventType: string;
  summary: string;
  whatChanged: string;
  tradingRelevance: string;
  direction: PremarketDirection;
  importanceScore: number;
  confidenceScore: number;
  timeHorizon: string;
  novelty: AiNewsNovelty;
  expectedVolatility: AiNewsExpectedVolatility;
  affectedTickers: string[];
  needsReview: boolean;
};

export type PremarketAiMarketContextAvailableAsset = {
  assetId: string;
  displaySymbol: string;
  displayName: string;
  assetType: MarketContextAssetType;
  role: MarketContextRole;
  status: "available";
  current: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  previousClose: number;
  fetchedAt: string;
};

export type PremarketAiMarketContextUnavailableAsset = {
  assetId: string;
  displaySymbol: string;
  status: "unavailable" | "provider_error";
};

export type PremarketAiMarketContext = {
  status: "available" | "unavailable";
  availableAssets: PremarketAiMarketContextAvailableAsset[];
  unavailableAssets: PremarketAiMarketContextUnavailableAsset[];
};

export type PremarketAiContext = {
  planDate: string;
  locale: PremarketAiLocale;
  watchlist: PremarketAiWatchlistContextItem[];
  existingPlan: PremarketAiExistingPlan | null;
  researchItems: PremarketAiResearchContextItem[];
  newsAnalyses: PremarketAiNewsContextItem[];
  marketContext: PremarketAiMarketContext;
};

export type PremarketAiDraftMetadata = {
  planDate: string;
  locale: PremarketAiLocale;
  model: string;
  promptVersion: string;
  inputHash: string;
  inputTokens: number;
  outputTokens: number;
  newsItemsUsed: number;
  researchItemsUsed: number;
  watchlistItemsConsidered: number;
  marketContextAssetsAvailable: number;
  marketContextAssetsUnavailable: number;
};

export type PremarketAiDraftResponse = {
  ok: true;
  draft: PremarketAiDraft;
  metadata: PremarketAiDraftMetadata;
};

export type PremarketAiDraftErrorResponse = {
  ok: false;
  code: string;
  message: string;
};

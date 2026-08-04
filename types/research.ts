export type ResearchItemType =
  | "user-observation"
  | "user-hypothesis"
  | "reported-claim"
  | "question-for-ai";

export type ResearchItemDatabaseType =
  | "user_observation"
  | "user_hypothesis"
  | "reported_claim"
  | "question_for_ai";

export type ResearchSector =
  | "semiconductors"
  | "memory-storage"
  | "semiconductor-equipment"
  | "enterprise-software"
  | "cybersecurity"
  | "megacap-technology"
  | "consumer"
  | "fintech-payments"
  | "healthcare"
  | "macro-market"
  | "other";

export type ResearchDirection = "bullish" | "bearish" | "mixed" | "neutral" | "unclear";

export type ResearchConfidence = 1 | 2 | 3 | 4 | 5;

export type ResearchStatus = "unreviewed" | "reviewed";

export type ResearchItemInput = {
  title: string;
  content: string;
  itemType: ResearchItemType;
  tickers: string[];
  sector: ResearchSector;
  direction: ResearchDirection;
  confidence: ResearchConfidence;
  sourceName: string;
  sourceUrl: string;
  aiQuestion: string;
};

export type ResearchItem = ResearchItemInput & {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: ResearchStatus;
};

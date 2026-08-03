export type ResearchItemType =
  | "user-observation"
  | "user-hypothesis"
  | "reported-claim"
  | "question-for-ai";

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
  type: ResearchItemType;
  tickers: string[];
  sector: ResearchSector;
  direction: ResearchDirection;
  confidence: ResearchConfidence;
  sourceName: string;
  sourceUrl: string;
  aiVerification: string;
};

export type ResearchItem = ResearchItemInput & {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: ResearchStatus;
};

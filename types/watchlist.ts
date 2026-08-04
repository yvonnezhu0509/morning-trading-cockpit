export const WATCHLIST_SECTORS = [
  "Semiconductors",
  "Memory & Storage",
  "Semiconductor Equipment",
  "Enterprise Software",
  "Cybersecurity",
  "Megacap Technology",
  "Consumer Internet",
  "Consumer",
  "Fintech & Payments",
  "Automotive & AI",
  "Healthcare",
  "Financials",
  "Macro / ETF",
  "Other",
] as const;

export type WatchlistSector = (typeof WATCHLIST_SECTORS)[number];

export type WatchlistPriority = "A" | "B" | "C";

export type WatchlistItemInput = {
  ticker: string;
  companyName: string;
  sector: WatchlistSector;
  theme: string;
  priority: WatchlistPriority;
  active: boolean;
  notes: string;
  sortOrder: number;
};

export type WatchlistItem = WatchlistItemInput & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

export type StarterWatchlistResult = {
  createdItems: WatchlistItem[];
  addedCount: number;
  skippedCount: number;
};

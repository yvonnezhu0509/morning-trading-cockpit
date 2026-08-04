import type {
  WatchlistItem,
  WatchlistItemInput,
  WatchlistPriority,
} from "@/types/watchlist";
import type { TranslationKey } from "@/i18n/get-dictionary";

export const WATCHLIST_PRIORITY_OPTIONS = [
  { value: "A", labelKey: "watchlist.priority.A" },
  { value: "B", labelKey: "watchlist.priority.B" },
  { value: "C", labelKey: "watchlist.priority.C" },
] as const satisfies ReadonlyArray<{ value: WatchlistPriority; labelKey: TranslationKey }>;

export const WATCHLIST_SECTOR_LABEL_KEYS = {
  Semiconductors: "sector.Semiconductors",
  "Memory & Storage": "sector.Memory & Storage",
  "Semiconductor Equipment": "sector.Semiconductor Equipment",
  "Enterprise Software": "sector.Enterprise Software",
  Cybersecurity: "sector.Cybersecurity",
  "Megacap Technology": "sector.Megacap Technology",
  "Consumer Internet": "sector.Consumer Internet",
  Consumer: "sector.Consumer",
  "Fintech & Payments": "sector.Fintech & Payments",
  "Automotive & AI": "sector.Automotive & AI",
  Healthcare: "sector.Healthcare",
  Financials: "sector.Financials",
  "Macro / ETF": "sector.Macro / ETF",
  Other: "sector.Other",
} as const satisfies Record<WatchlistItemInput["sector"], TranslationKey>;

export const STARTER_WATCHLIST = [
  ["NVDA", "NVIDIA", "Semiconductors", "AI Compute", "A"],
  ["AMD", "Advanced Micro Devices", "Semiconductors", "AI Compute / CPU", "A"],
  ["AVGO", "Broadcom", "Semiconductors", "AI Networking / Custom Silicon", "A"],
  ["MU", "Micron Technology", "Memory & Storage", "DRAM / HBM", "A"],
  ["WDC", "Western Digital", "Memory & Storage", "HDD / Storage", "A"],
  ["SNDK", "SanDisk", "Memory & Storage", "NAND Flash", "A"],
  ["TSM", "Taiwan Semiconductor", "Semiconductors", "Foundry", "A"],
  ["ASML", "ASML Holding", "Semiconductor Equipment", "Lithography", "A"],
  ["ARM", "Arm Holdings", "Semiconductors", "CPU Architecture", "A"],
  ["MSFT", "Microsoft", "Megacap Technology", "Cloud / Enterprise AI", "A"],
  ["GOOGL", "Alphabet", "Megacap Technology", "Search / Cloud / AI", "A"],
  ["AMZN", "Amazon", "Megacap Technology", "AWS / Commerce", "A"],
  ["NOW", "ServiceNow", "Enterprise Software", "Workflow Software", "A"],
  ["CRM", "Salesforce", "Enterprise Software", "CRM / AI Agents", "A"],
  ["INTU", "Intuit", "Enterprise Software", "Financial Software", "A"],
  ["PLTR", "Palantir", "Enterprise Software", "AI Platform", "A"],
  ["V", "Visa", "Fintech & Payments", "Card Network", "A"],
  ["UBER", "Uber Technologies", "Consumer Internet", "Mobility / Delivery", "A"],
  ["TSLA", "Tesla", "Automotive & AI", "EV / Autonomy", "A"],
  ["AMAT", "Applied Materials", "Semiconductor Equipment", "Wafer Equipment", "B"],
  ["LRCX", "Lam Research", "Semiconductor Equipment", "Etch / Deposition", "B"],
  ["KLAC", "KLA", "Semiconductor Equipment", "Process Control", "B"],
  ["QCOM", "Qualcomm", "Semiconductors", "Mobile / Edge AI", "B"],
  ["MRVL", "Marvell Technology", "Semiconductors", "Data-center Connectivity", "B"],
  ["AAPL", "Apple", "Megacap Technology", "Consumer Devices", "B"],
  ["META", "Meta Platforms", "Megacap Technology", "Ads / AI", "B"],
  ["MDB", "MongoDB", "Enterprise Software", "Database", "B"],
  ["SNOW", "Snowflake", "Enterprise Software", "Cloud Data", "B"],
  ["OKTA", "Okta", "Cybersecurity", "Identity", "B"],
  ["FTNT", "Fortinet", "Cybersecurity", "Network Security", "B"],
  ["CRWD", "CrowdStrike", "Cybersecurity", "Endpoint Security", "B"],
  ["PANW", "Palo Alto Networks", "Cybersecurity", "Security Platform", "B"],
  ["PYPL", "PayPal", "Fintech & Payments", "Payments", "B"],
  ["SOFI", "SoFi Technologies", "Fintech & Payments", "Digital Banking", "B"],
  ["NFLX", "Netflix", "Consumer Internet", "Streaming", "B"],
  ["NKE", "Nike", "Consumer", "Apparel", "B"],
  ["ELF", "e.l.f. Beauty", "Consumer", "Beauty", "B"],
  ["CELH", "Celsius Holdings", "Consumer", "Energy Drinks", "B"],
  ["HCA", "HCA Healthcare", "Healthcare", "Hospitals", "B"],
  ["BRK.B", "Berkshire Hathaway", "Financials", "Diversified Holding", "B"],
  ["IBM", "IBM", "Enterprise Software", "Hybrid Cloud / AI", "B"],
] as const satisfies ReadonlyArray<
  readonly [
    WatchlistItemInput["ticker"],
    WatchlistItemInput["companyName"],
    WatchlistItemInput["sector"],
    WatchlistItemInput["theme"],
    WatchlistPriority,
  ]
>;

export function normalizeTicker(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

export function isValidTicker(value: string): boolean {
  const ticker = normalizeTicker(value);
  return ticker.length <= 20 && /^[A-Z0-9]+(?:[.-][A-Z0-9]+)*$/.test(ticker);
}

export function sortWatchlistItems(items: WatchlistItem[]): WatchlistItem[] {
  return items.toSorted((a, b) => {
    if (a.active !== b.active) {
      return a.active ? -1 : 1;
    }

    const priorityOrder = a.priority.localeCompare(b.priority);
    if (priorityOrder !== 0) {
      return priorityOrder;
    }

    const sortOrder = a.sortOrder - b.sortOrder;
    return sortOrder !== 0 ? sortOrder : a.ticker.localeCompare(b.ticker);
  });
}

import type { AiNewsAnalysisOutput } from "@/types/ai-news-analysis";

export type TickerCompanyName = {
  ticker: string;
  companyName: string;
};

export type GroundAffectedTickersInput = {
  title: string;
  summary: string;
  candidateTickers: readonly string[];
  tickerCompanyNames: readonly TickerCompanyName[];
};

const COMPANY_SUFFIX_PATTERN =
  /\b(?:incorporated|inc|corporation|corp|limited|ltd|plc|class\s+[ab])\b\.?/giu;

/**
 * Uppercase terms that commonly appear in financial news but are not evidence
 * of a referenced security. Keep this exported so new false positives can be
 * added without changing the extraction algorithm.
 */
export const EXPLICIT_TICKER_DENYLIST = [
  "AI",
  "CEO",
  "ETF",
  "IPO",
  "GDP",
  "CPI",
  "SEC",
  "US",
  "USA",
  "USD",
  "ADR",
  "EPS",
  "Q1",
  "Q2",
  "Q3",
  "Q4",
  "NASDAQ",
  "NYSE",
  "AMEX",
  "OTC",
] as const;

const explicitTickerDenylist = new Set<string>(EXPLICIT_TICKER_DENYLIST);
const EXPLICIT_TICKER_PATTERNS = [
  /\b(?:NASDAQ|NYSE|AMEX)\s*:\s*([A-Z]{1,5})\b/g,
  /\$([A-Z]{1,5})\b/g,
  /\(([A-Z]{1,5})\)/g,
  /\b([A-Z]{2,5})\b/g,
] as const;

function escapeRegularExpression(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizedCandidateTickers(values: readonly string[]): string[] {
  const normalized = values
    .map((value) => value.trim().toUpperCase())
    .filter((value) => /^[A-Z][A-Z0-9.-]{0,9}$/.test(value));
  return [...new Set(normalized)];
}

type ExplicitTickerMatch = {
  ticker: string;
  index: number;
  patternOrder: number;
};

/**
 * Extracts ticker-shaped symbols directly from the database news title and
 * summary. It does not consult candidate metadata, Watchlist data, or model
 * output, so an explicit symbol remains grounded even when it is not known to
 * either of those sources.
 */
export function extractExplicitTickerSymbols(factualText: string): string[] {
  const matches: ExplicitTickerMatch[] = [];

  EXPLICIT_TICKER_PATTERNS.forEach((pattern, patternOrder) => {
    for (const match of factualText.matchAll(pattern)) {
      const ticker = match[1]?.toUpperCase();
      if (!ticker || explicitTickerDenylist.has(ticker)) continue;

      matches.push({
        ticker,
        index: (match.index ?? 0) + match[0].indexOf(match[1]),
        patternOrder,
      });
    }
  });

  matches.sort(
    (left, right) => left.index - right.index || left.patternOrder - right.patternOrder,
  );

  const seen = new Set<string>();
  return matches.flatMap(({ ticker }) => {
    if (seen.has(ticker)) return [];
    seen.add(ticker);
    return [ticker];
  });
}

function normalizeSearchText(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeCompanyNameForMatching(value: string): string {
  return normalizeSearchText(value.replace(COMPANY_SUFFIX_PATTERN, " "));
}

function containsTickerToken(text: string, ticker: string): boolean {
  const escapedTicker = escapeRegularExpression(ticker);
  return new RegExp(`(^|[^A-Z0-9])${escapedTicker}(?=$|[^A-Z0-9])`, "iu").test(text);
}

function containsCompanyName(text: string, companyName: string): boolean {
  const normalizedName = normalizeCompanyNameForMatching(companyName);
  if (!normalizedName) return false;
  return ` ${normalizeSearchText(text)} `.includes(` ${normalizedName} `);
}

export function groundAffectedTickers(input: GroundAffectedTickersInput): string[] {
  const factualText = `${input.title}\n${input.summary}`;
  const groundedTickers = extractExplicitTickerSymbols(factualText);
  const seen = new Set(groundedTickers);
  const candidateTickers = normalizedCandidateTickers(input.candidateTickers);
  const companyNames = new Map<string, string>();
  input.tickerCompanyNames.forEach(({ ticker, companyName }) => {
    const normalizedTicker = ticker.trim().toUpperCase();
    if (normalizedTicker && companyName.trim() && !companyNames.has(normalizedTicker)) {
      companyNames.set(normalizedTicker, companyName);
    }
  });

  candidateTickers.forEach((ticker) => {
    if (
      ticker.length > 1 &&
      !seen.has(ticker) &&
      containsTickerToken(factualText, ticker)
    ) {
      seen.add(ticker);
      groundedTickers.push(ticker);
    }
  });

  candidateTickers.forEach((ticker) => {
    if (ticker.length === 1 || seen.has(ticker)) return;
    const companyName = companyNames.get(ticker);
    if (companyName && containsCompanyName(factualText, companyName)) {
      seen.add(ticker);
      groundedTickers.push(ticker);
    }
  });

  return groundedTickers;
}

function analysisFreeText(output: AiNewsAnalysisOutput): string[] {
  return [
    output.summary,
    output.what_changed,
    output.trading_relevance,
    ...output.facts,
    ...output.inferences,
    ...output.risks,
  ].filter((value) => value.trim());
}

export function hasCandidateTickerLeakage(input: {
  output: AiNewsAnalysisOutput;
  candidateTickers: readonly string[];
  groundedTickers: readonly string[];
  tickerCompanyNames: readonly TickerCompanyName[];
}): boolean {
  const grounded = new Set(input.groundedTickers.map((ticker) => ticker.toUpperCase()));
  const freeText = analysisFreeText(input.output).join("\n");
  const companyNames = new Map(
    input.tickerCompanyNames.map(({ ticker, companyName }) => [
      ticker.trim().toUpperCase(),
      companyName,
    ]),
  );

  return normalizedCandidateTickers(input.candidateTickers).some((ticker) => {
    if (grounded.has(ticker)) return false;
    if (containsTickerToken(freeText, ticker)) return true;
    const companyName = companyNames.get(ticker);
    return companyName ? containsCompanyName(freeText, companyName) : false;
  });
}

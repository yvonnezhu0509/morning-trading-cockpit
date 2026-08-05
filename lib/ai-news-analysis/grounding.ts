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

function escapeRegularExpression(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizedCandidateTickers(values: readonly string[]): string[] {
  const normalized = values
    .map((value) => value.trim().toUpperCase())
    .filter((value) => /^[A-Z][A-Z0-9.-]{0,9}$/.test(value));
  return [...new Set(normalized)];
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
  const companyNames = new Map<string, string>();
  input.tickerCompanyNames.forEach(({ ticker, companyName }) => {
    const normalizedTicker = ticker.trim().toUpperCase();
    if (normalizedTicker && companyName.trim() && !companyNames.has(normalizedTicker)) {
      companyNames.set(normalizedTicker, companyName);
    }
  });

  return normalizedCandidateTickers(input.candidateTickers).filter((ticker) => {
    if (containsTickerToken(factualText, ticker)) return true;
    const companyName = companyNames.get(ticker);
    return companyName ? containsCompanyName(factualText, companyName) : false;
  });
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

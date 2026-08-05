import { createHash } from "node:crypto";

export type AiNewsHashInput = {
  title: string;
  summary: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  tickers: string[];
  tickerCompanyNames: Array<{ ticker: string; companyName: string }>;
  category: string | null;
  model: string;
  promptVersion: string;
  analysisLocale: "en-US" | "zh-CN";
};

export function createAiNewsInputHash(input: AiNewsHashInput): string {
  const stableInput = {
    title: input.title,
    summary: input.summary,
    sourceName: input.sourceName,
    sourceUrl: input.sourceUrl,
    publishedAt: input.publishedAt,
    tickers: [...input.tickers].sort(),
    tickerCompanyNames: [...input.tickerCompanyNames]
      .map(({ ticker, companyName }) => ({
        ticker: ticker.trim().toUpperCase(),
        companyName: companyName.trim(),
      }))
      .sort((left, right) =>
        left.ticker.localeCompare(right.ticker) ||
        left.companyName.localeCompare(right.companyName),
      ),
    category: input.category,
    model: input.model,
    promptVersion: input.promptVersion,
    analysisLocale: input.analysisLocale,
  };

  return createHash("sha256").update(JSON.stringify(stableInput), "utf8").digest("hex");
}

import type {
  AiNewsAnalysisLocale,
  AiNewsAnalysisOutput,
} from "@/types/ai-news-analysis";

const HAN_CHARACTER_PATTERN = /\p{Script=Han}/gu;
const LATIN_CHARACTER_PATTERN = /[A-Za-z]/g;

function countMatches(value: string, pattern: RegExp): number {
  return value.match(pattern)?.length ?? 0;
}

function containsChinese(value: string): boolean {
  return countMatches(value, HAN_CHARACTER_PATTERN) > 0;
}

function isPrimarilyChinese(value: string): boolean {
  const hanCount = countMatches(value, HAN_CHARACTER_PATTERN);
  const latinCount = countMatches(value, LATIN_CHARACTER_PATTERN);
  return hanCount > 0 && hanCount > latinCount;
}

function arrayItems(output: AiNewsAnalysisOutput): string[] {
  return [...output.facts, ...output.inferences, ...output.risks].filter((value) =>
    value.trim(),
  );
}

export function validateAnalysisLanguage(
  output: AiNewsAnalysisOutput,
  locale: AiNewsAnalysisLocale,
): boolean {
  const primaryText = [output.summary, output.what_changed, output.trading_relevance];
  const listText = arrayItems(output);
  const allFreeText = [...primaryText, ...listText].join("\n");

  if (locale === "zh-CN") {
    if (!primaryText.every(containsChinese) || !listText.every(containsChinese)) return false;
    const hanCount = countMatches(allFreeText, HAN_CHARACTER_PATTERN);
    const latinCount = countMatches(allFreeText, LATIN_CHARACTER_PATTERN);
    return hanCount >= 6 && hanCount / Math.max(1, hanCount + latinCount) >= 0.25;
  }

  return (
    !primaryText.some(isPrimarilyChinese) &&
    !listText.some(isPrimarilyChinese) &&
    !isPrimarilyChinese(allFreeText)
  );
}

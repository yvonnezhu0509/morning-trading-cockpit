import type { PremarketAiDraft, PremarketAiLocale } from "@/types/premarket-ai";

const HAN = /\p{Script=Han}/gu;
const LATIN = /[A-Za-z]/g;

function count(value: string, pattern: RegExp): number {
  return value.match(pattern)?.length ?? 0;
}

export function premarketAiFreeText(draft: PremarketAiDraft): string[] {
  return [
    draft.market_regime.rationale,
    draft.executive_summary,
    ...draft.focus_themes.flatMap((item) => [item.theme, item.why_it_matters]),
    ...draft.market_risks.flatMap((item) => [item.risk, item.evidence]),
    ...draft.focus_stocks.flatMap((item) => [item.catalyst, item.what_changed, item.bullish_case, item.bearish_case, item.confirmation_trigger, item.invalidation, item.do_not_trade_condition, item.evidence_summary]),
    ...draft.unresolved_questions,
    ...draft.cross_checks,
  ].map((value) => value.trim()).filter(Boolean);
}

function primarilyChinese(value: string): boolean {
  const han = count(value, HAN);
  const latin = count(value, LATIN);
  return han > 0 && han > latin;
}

export function validatePremarketAiLanguage(
  draft: PremarketAiDraft,
  locale: PremarketAiLocale,
): boolean {
  const texts = premarketAiFreeText(draft);
  if (texts.length === 0) return false;
  if (locale === "zh-CN") {
    if (!texts.every((text) => count(text, HAN) > 0)) return false;
    const combined = texts.join("\n");
    const han = count(combined, HAN);
    const latin = count(combined, LATIN);
    return han >= 12 && han / Math.max(1, han + latin) >= 0.25;
  }
  return !texts.some(primarilyChinese) && !primarilyChinese(texts.join("\n"));
}

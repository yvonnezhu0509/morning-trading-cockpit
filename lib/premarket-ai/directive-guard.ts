import type { PremarketAiDraft } from "@/types/premarket-ai";

const FORBIDDEN_PATTERNS = [
  /\bbuy\s+now\b/i,
  /\bsell\s+now\b/i,
  /\bshort\s+now\b/i,
  /\bstrong\s+buy\b/i,
  /\bstrong\s+sell\b/i,
  /\bguaranteed\s+(?:return|profit)\b/i,
  /\b(?:position(?:\s+size)?|allocate|allocation)\s*(?:of\s*)?\d{1,3}\s*%/i,
  /\b\d{1,3}\s*%\s*(?:position|allocation)\b/i,
  /立即买入/u,
  /现在买入/u,
  /立即卖出/u,
  /现在卖出/u,
  /立即做空/u,
  /强烈买入/u,
  /强烈卖出/u,
  /保证收益/u,
  /保证盈利/u,
  /(?:仓位|配置|分配)[^。；\n]{0,12}\d{1,3}\s*%/u,
  /\d{1,3}\s*%[^。；\n]{0,8}(?:仓位|配置)/u,
] as const;

export function hasForbiddenPremarketTradingDirective(draft: PremarketAiDraft): boolean {
  const text = [
    draft.market_regime.rationale,
    draft.executive_summary,
    ...draft.focus_themes.flatMap((item) => [item.theme, item.why_it_matters]),
    ...draft.market_risks.flatMap((item) => [item.risk, item.evidence]),
    ...draft.focus_stocks.flatMap((item) => [item.catalyst, item.what_changed, item.bullish_case, item.bearish_case, item.confirmation_trigger, item.invalidation, item.do_not_trade_condition, item.evidence_summary]),
    ...draft.unresolved_questions,
    ...draft.cross_checks,
  ].join("\n");
  return FORBIDDEN_PATTERNS.some((pattern) => pattern.test(text));
}

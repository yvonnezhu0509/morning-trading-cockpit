export const PREMARKET_AI_DRAFT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    market_regime: {
      type: "object",
      additionalProperties: false,
      properties: {
        label: { type: "string", enum: ["risk_on", "risk_off", "mixed", "event_driven", "unclear"] },
        confidence_score: { type: "integer", minimum: 0, maximum: 100 },
        rationale: { type: "string", description: "Evidence-limited rationale; do not derive a regime by simply netting news directions." },
      },
      required: ["label", "confidence_score", "rationale"],
    },
    executive_summary: { type: "string" },
    focus_themes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          theme: { type: "string" },
          why_it_matters: { type: "string" },
          related_tickers: { type: "array", items: { type: "string" } },
          importance_score: { type: "integer", minimum: 0, maximum: 100 },
        },
        required: ["theme", "why_it_matters", "related_tickers", "importance_score"],
      },
    },
    market_risks: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          risk: { type: "string" },
          evidence: { type: "string" },
          affected_tickers: { type: "array", items: { type: "string" } },
        },
        required: ["risk", "evidence", "affected_tickers"],
      },
    },
    focus_stocks: {
      type: "array",
      maxItems: 10,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          ticker: { type: "string", description: "One uppercase ticker from the active watchlist only." },
          classification: { type: "string", enum: ["focus", "watch", "background"] },
          directional_bias: { type: "string", enum: ["bullish", "bearish", "mixed", "neutral", "unclear"] },
          priority_score: { type: "integer", minimum: 0, maximum: 100 },
          catalyst: { type: "string" },
          what_changed: { type: "string" },
          bullish_case: { type: "string", description: "Conditional research scenario, never a direct instruction to trade." },
          bearish_case: { type: "string", description: "Conditional research scenario, never a direct instruction to trade." },
          confirmation_trigger: { type: "string", description: "Observable confirmation without invented price levels." },
          invalidation: { type: "string", description: "Observable evidence that would weaken the scenario." },
          do_not_trade_condition: { type: "string", description: "A conditional reason to stand aside, not a direct buy/sell command." },
          evidence_summary: { type: "string", description: "State clearly when evidence is a user observation or existing user plan rather than verified news." },
          source_types: { type: "array", items: { type: "string", enum: ["news", "user_observation", "existing_plan"] } },
          confidence_score: { type: "integer", minimum: 0, maximum: 100 },
        },
        required: ["ticker", "classification", "directional_bias", "priority_score", "catalyst", "what_changed", "bullish_case", "bearish_case", "confirmation_trigger", "invalidation", "do_not_trade_condition", "evidence_summary", "source_types", "confidence_score"],
      },
    },
    unresolved_questions: { type: "array", items: { type: "string" } },
    cross_checks: { type: "array", items: { type: "string" } },
  },
  required: ["market_regime", "executive_summary", "focus_themes", "market_risks", "focus_stocks", "unresolved_questions", "cross_checks"],
} as const;

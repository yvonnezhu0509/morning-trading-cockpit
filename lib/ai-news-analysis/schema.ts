export const AI_NEWS_ANALYSIS_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    event_type: {
      type: "string",
      description:
        "Prefer a normalized label: company_earnings, company_guidance, product_launch, partnership_or_order, merger_or_acquisition, regulatory_or_legal, management_change, analyst_action, macro_or_industry_event, market_commentary, etf_or_stock_recommendation, promotional_content, or unclear.",
    },
    summary: {
      type: "string",
      description: "A concise summary grounded only in the supplied title and summary.",
    },
    what_changed: {
      type: "string",
      description:
        "The specific new verifiable event. If none is identified, explicitly state that there is no new company-level event and characterize the content as commentary or recommendation.",
    },
    trading_relevance: {
      type: "string",
      description:
        "Why this supplied record does or does not matter for premarket research, without turning commentary into investment advice.",
    },
    direction: {
      type: "string",
      description:
        "Potential directional effect of a newly presented, verifiable event on directly affected stocks. Author opinion, recommendations, valuation appeal, or a prior price decline alone are not bullish or bearish; use neutral or unclear when evidence is insufficient.",
      enum: ["bullish", "bearish", "mixed", "neutral", "unclear"],
    },
    importance_score: {
      type: "integer",
      description:
        "Premarket and short-term preparation value, scored independently from confidence: 0-10 negligible commentary/background, 11-30 low without a specific event, 31-50 limited or uncertain new information, 51-70 important clear event, 71-85 high-impact earnings/guidance/orders/regulation/M&A/product/management event, 86-100 exceptional surprise likely to reset near-term expectations.",
      minimum: 0,
      maximum: 100,
    },
    confidence_score: {
      type: "integer",
      description:
        "Confidence in the extraction and directional interpretation, not importance: 0-20 unintelligible or contradictory, 21-40 very limited or mismatched, 41-60 broad topic only, 61-80 clear consistent title and summary, 81-100 clear specific verifiable event facts. Low importance does not imply low confidence.",
      minimum: 0,
      maximum: 100,
    },
    time_horizon: {
      type: "string",
      enum: [
        "intraday",
        "one_to_three_days",
        "one_to_two_weeks",
        "longer_term",
        "unclear",
      ],
    },
    novelty: {
      type: "string",
      description:
        "Whether the supplied text identifies a new development. Opinion, listicles, ETF recommendations, promotional content, evergreen commentary, and a newly published recap must not be labeled new_development without a new verifiable event.",
      enum: ["new_development", "follow_up", "repeated_background", "unclear"],
    },
    expected_volatility: {
      type: "string",
      enum: ["low", "medium", "high", "unclear"],
    },
    affected_tickers: {
      type: "array",
      description:
        "Uppercase tickers explicitly mentioned in the title or summary, or directly and clearly affected by the specific event. Candidate input ticker metadata must not be mechanically copied; an empty array is valid.",
      items: { type: "string" },
    },
    facts: {
      type: "array",
      description:
        "Event facts stated directly in the title or summary. Never include source name, publication date, URL, candidate ticker metadata, unsupported background, or model inference.",
      items: { type: "string" },
    },
    inferences: {
      type: "array",
      description:
        "Concise interpretations clearly identifiable as inference and grounded in the supplied title and summary; do not invent unsupported causes.",
      items: { type: "string" },
    },
    risks: {
      type: "array",
      description:
        "Uncertainties in the interpretation, such as sparse text, missing ETF details, unreliable ticker metadata, no new company event, or unclear affected assets; do not invent fundamental risks.",
      items: { type: "string" },
    },
    needs_review: {
      type: "boolean",
      description:
        "True when evidence is sparse, conflicting, recommendation-oriented, promotional, ticker metadata may not match, affected assets are unclear, or direction depends on opinion.",
    },
  },
  required: [
    "event_type",
    "summary",
    "what_changed",
    "trading_relevance",
    "direction",
    "importance_score",
    "confidence_score",
    "time_horizon",
    "novelty",
    "expected_volatility",
    "affected_tickers",
    "facts",
    "inferences",
    "risks",
    "needs_review",
  ],
} as const;

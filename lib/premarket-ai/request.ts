import type { PremarketAiLocale } from "@/types/premarket-ai";

export type PremarketAiDraftRequest = {
  planDate: string;
  locale: PremarketAiLocale;
  force: boolean;
};

export class PremarketAiRequestValidationError extends Error {
  constructor() {
    super("INVALID_PREMARKET_AI_REQUEST");
    this.name = "PremarketAiRequestValidationError";
  }
}

export function isValidPremarketAiPlanDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.getUTCFullYear() === Number(match[1]) &&
    parsed.getUTCMonth() + 1 === Number(match[2]) &&
    parsed.getUTCDate() === Number(match[3])
  );
}

export function parsePremarketAiDraftRequest(
  value: unknown,
  defaults: { planDate: string; locale: PremarketAiLocale },
): PremarketAiDraftRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new PremarketAiRequestValidationError();
  }
  const body = value as Record<string, unknown>;
  const allowed = new Set(["planDate", "locale", "force"]);
  if (Object.keys(body).some((key) => !allowed.has(key))) {
    throw new PremarketAiRequestValidationError();
  }
  const planDate = body.planDate === undefined ? defaults.planDate : body.planDate;
  const locale = body.locale === undefined ? defaults.locale : body.locale;
  const force = body.force === undefined ? false : body.force;
  if (
    !isValidPremarketAiPlanDate(planDate) ||
    (locale !== "en-US" && locale !== "zh-CN") ||
    typeof force !== "boolean"
  ) throw new PremarketAiRequestValidationError();
  return { planDate, locale, force };
}

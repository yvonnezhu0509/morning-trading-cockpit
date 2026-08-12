import type {
  PlaybookCreateInput,
  PlaybookDirection,
  PlaybookUpdateInput,
} from "@/types/playbook";

export const PLAYBOOK_NAME_MAX_LENGTH = 120;
export const PLAYBOOK_DESCRIPTION_MAX_LENGTH = 1000;
export const PLAYBOOK_CATEGORY_MAX_LENGTH = 80;
export const PLAYBOOK_RULE_MAX_LENGTH = 500;

export type PlaybookValidationErrorCode =
  | "INVALID_NAME"
  | "NAME_TOO_LONG"
  | "INVALID_DESCRIPTION"
  | "DESCRIPTION_TOO_LONG"
  | "INVALID_CATEGORY"
  | "CATEGORY_TOO_LONG"
  | "INVALID_DIRECTION"
  | "INVALID_ACTIVE"
  | "INVALID_RULE_LIST"
  | "RULE_TOO_LONG";

const directions = new Set<string>(["long", "short", "both"]);

export class PlaybookValidationError extends Error {
  readonly code: PlaybookValidationErrorCode;

  constructor(code: PlaybookValidationErrorCode) {
    super(code);
    this.name = "PlaybookValidationError";
    this.code = code;
  }
}

function throwValidationError(code: PlaybookValidationErrorCode): never {
  throw new PlaybookValidationError(code);
}

export function isPlaybookDirection(value: unknown): value is PlaybookDirection {
  return typeof value === "string" && directions.has(value);
}

export function normalizePlaybookName(value: string): string {
  if (typeof value !== "string") {
    return throwValidationError("INVALID_NAME");
  }

  return value.trim();
}

export function normalizePlaybookCategory(
  value: string | null | undefined,
): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    return throwValidationError("INVALID_CATEGORY");
  }

  return value.trim() || null;
}

export function normalizePlaybookNarrative(
  value: string | null | undefined,
): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") {
    return throwValidationError("INVALID_DESCRIPTION");
  }

  return value.trim() || null;
}

export function normalizePlaybookRuleList(
  value: readonly string[] | string,
): string[] {
  const items = typeof value === "string" ? value.split(/\r?\n/) : value;
  if (!Array.isArray(items)) {
    return throwValidationError("INVALID_RULE_LIST");
  }

  const normalized: string[] = [];
  for (const item of items) {
    if (typeof item !== "string") {
      return throwValidationError("INVALID_RULE_LIST");
    }

    const rule = item.trim();
    if (rule) normalized.push(rule);
  }

  return normalized;
}

function validateRuleList(value: unknown): asserts value is string[] {
  if (!Array.isArray(value)) {
    return throwValidationError("INVALID_RULE_LIST");
  }

  for (const rule of value) {
    if (typeof rule !== "string" || !rule || rule.trim() !== rule) {
      return throwValidationError("INVALID_RULE_LIST");
    }
    if (rule.length > PLAYBOOK_RULE_MAX_LENGTH) {
      return throwValidationError("RULE_TOO_LONG");
    }
  }
}

function validateNormalizedPlaybookInput(
  input: PlaybookCreateInput | PlaybookUpdateInput,
): void {
  if (!input.name) throwValidationError("INVALID_NAME");
  if (input.name.length > PLAYBOOK_NAME_MAX_LENGTH) {
    throwValidationError("NAME_TOO_LONG");
  }

  if (!input.description) throwValidationError("INVALID_DESCRIPTION");
  if (input.description.length > PLAYBOOK_DESCRIPTION_MAX_LENGTH) {
    throwValidationError("DESCRIPTION_TOO_LONG");
  }

  if (
    input.category !== null &&
    (typeof input.category !== "string" ||
      !input.category ||
      input.category.trim() !== input.category)
  ) {
    throwValidationError("INVALID_CATEGORY");
  }
  if (input.category !== null && input.category.length > PLAYBOOK_CATEGORY_MAX_LENGTH) {
    throwValidationError("CATEGORY_TOO_LONG");
  }

  if (!isPlaybookDirection(input.direction)) {
    throwValidationError("INVALID_DIRECTION");
  }
  if (typeof input.active !== "boolean") {
    throwValidationError("INVALID_ACTIVE");
  }

  validateRuleList(input.entryCriteria);
  validateRuleList(input.invalidationConditions);
  validateRuleList(input.managementRules);
  validateRuleList(input.riskRules);
  validateRuleList(input.mistakesToAvoid);
}

export function normalizePlaybookInput(
  input: PlaybookCreateInput | PlaybookUpdateInput,
): PlaybookCreateInput {
  const description = normalizePlaybookNarrative(input.description) ?? "";
  const normalized: PlaybookCreateInput = {
    name: normalizePlaybookName(input.name),
    category: normalizePlaybookCategory(input.category),
    direction: input.direction,
    active: input.active,
    description,
    marketConditions: normalizePlaybookNarrative(input.marketConditions),
    entryCriteria: normalizePlaybookRuleList(input.entryCriteria),
    invalidationConditions: normalizePlaybookRuleList(input.invalidationConditions),
    managementRules: normalizePlaybookRuleList(input.managementRules),
    riskRules: normalizePlaybookRuleList(input.riskRules),
    mistakesToAvoid: normalizePlaybookRuleList(input.mistakesToAvoid),
  };

  validateNormalizedPlaybookInput(normalized);
  return normalized;
}

export function validatePlaybookInput(
  input: PlaybookCreateInput | PlaybookUpdateInput,
): void {
  normalizePlaybookInput(input);
}

import type {
  UserPreferenceLocale,
  UserPreferences,
  UserPreferencesUpsertInput,
} from "@/types/user-preferences";

export const DEFAULT_USER_PREFERENCE_LOCALE =
  "en-US" satisfies UserPreferenceLocale;

export type UserPreferencesValidationErrorCode =
  | "INVALID_LOCALE"
  | "INVALID_INPUT"
  | "INVALID_ROW";

const supportedLocales = new Set<string>(["en-US", "zh-CN"]);
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class UserPreferencesValidationError extends Error {
  readonly code: UserPreferencesValidationErrorCode;

  constructor(code: UserPreferencesValidationErrorCode) {
    super(code);
    this.name = "UserPreferencesValidationError";
    this.code = code;
  }
}

function throwValidationError(
  code: UserPreferencesValidationErrorCode,
): never {
  throw new UserPreferencesValidationError(code);
}

function isValidTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function isUserPreferenceLocale(
  value: unknown,
): value is UserPreferenceLocale {
  return typeof value === "string" && supportedLocales.has(value);
}

export function normalizeUserPreferenceLocale(
  value: unknown,
): UserPreferenceLocale {
  return isUserPreferenceLocale(value)
    ? value
    : throwValidationError("INVALID_LOCALE");
}

export function resolveInitialUserPreferenceLocale(
  value: unknown,
): UserPreferenceLocale {
  if (value === null || value === undefined) {
    return DEFAULT_USER_PREFERENCE_LOCALE;
  }

  return normalizeUserPreferenceLocale(value);
}

export function normalizeUserPreferencesInput(
  input: UserPreferencesUpsertInput,
): UserPreferencesUpsertInput {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return throwValidationError("INVALID_INPUT");
  }

  return {
    locale: normalizeUserPreferenceLocale(
      (input as Partial<UserPreferencesUpsertInput>).locale,
    ),
  };
}

export function mapUserPreferencesRow(
  value: unknown,
  expectedUserId: string,
): UserPreferences {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return throwValidationError("INVALID_ROW");
  }

  const row = value as Partial<{
    user_id: unknown;
    locale: unknown;
    created_at: unknown;
    updated_at: unknown;
  }>;

  if (
    typeof row.user_id !== "string" ||
    !uuidPattern.test(row.user_id) ||
    row.user_id !== expectedUserId ||
    !isUserPreferenceLocale(row.locale) ||
    !isValidTimestamp(row.created_at) ||
    !isValidTimestamp(row.updated_at)
  ) {
    return throwValidationError("INVALID_ROW");
  }

  return {
    userId: row.user_id,
    locale: row.locale,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

import {
  mapUserPreferencesRow,
  normalizeUserPreferencesInput,
  UserPreferencesValidationError,
} from "@/lib/user-preferences";
import {
  isQueryNetworkError,
  type AppErrorCode,
} from "@/lib/app-errors";
import { createClient } from "@/lib/supabase/client";
import type {
  UserPreferences,
  UserPreferencesUpsertInput,
} from "@/types/user-preferences";

const USER_PREFERENCES_COLUMNS =
  "user_id,locale,created_at,updated_at";

type SupabaseQueryError = {
  code?: unknown;
  message?: unknown;
  details?: unknown;
  hint?: unknown;
};

export type UserPreferencesErrorCode =
  | AppErrorCode
  | "INVALID_USER_PREFERENCES_INPUT"
  | "INVALID_USER_PREFERENCES_ROW";

export class UserPreferencesError extends Error {
  readonly code: UserPreferencesErrorCode;

  constructor(code: UserPreferencesErrorCode) {
    super(code);
    this.name = "UserPreferencesError";
    this.code = code;
  }
}

function throwDatabaseError(
  error: SupabaseQueryError | null,
  operationCode: AppErrorCode,
): never {
  if (String(error?.code ?? "").trim() === "42501") {
    throw new UserPreferencesError("AUTH_REQUIRED");
  }
  if (isQueryNetworkError(error)) {
    throw new UserPreferencesError("NETWORK_ERROR");
  }

  throw new UserPreferencesError(operationCode);
}

function mapReturnedRow(value: unknown, userId: string): UserPreferences {
  try {
    return mapUserPreferencesRow(value, userId);
  } catch (error) {
    if (error instanceof UserPreferencesValidationError) {
      throw new UserPreferencesError("INVALID_USER_PREFERENCES_ROW");
    }
    throw error;
  }
}

async function getAuthenticatedClient() {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    if (
      error.name === "AuthSessionMissingError" ||
      error.status === 401 ||
      error.status === 403
    ) {
      throw new UserPreferencesError("AUTH_REQUIRED");
    }
    throw new UserPreferencesError("NETWORK_ERROR");
  }
  if (!data.user) throw new UserPreferencesError("AUTH_REQUIRED");

  return { supabase, userId: data.user.id };
}

export async function getUserPreferencesForUser(
  supabase: ReturnType<typeof createClient>,
  userId: string,
): Promise<UserPreferences | null> {
  const { data, error } = await supabase
    .from("user_preferences")
    .select(USER_PREFERENCES_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throwDatabaseError(error, "LOAD_FAILED");
  if (data === null) return null;

  return mapReturnedRow(data, userId);
}

export async function upsertUserPreferencesForUser(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  input: UserPreferencesUpsertInput,
): Promise<UserPreferences> {
  let normalized: UserPreferencesUpsertInput;
  try {
    normalized = normalizeUserPreferencesInput(input);
  } catch (error) {
    if (error instanceof UserPreferencesValidationError) {
      throw new UserPreferencesError("INVALID_USER_PREFERENCES_INPUT");
    }
    throw error;
  }

  const { data, error } = await supabase
    .from("user_preferences")
    .upsert(
      {
        user_id: userId,
        locale: normalized.locale,
      },
      { onConflict: "user_id" },
    )
    .select(USER_PREFERENCES_COLUMNS)
    .single();

  if (error) throwDatabaseError(error, "UPDATE_FAILED");
  return mapReturnedRow(data, userId);
}

export async function getUserPreferences(): Promise<UserPreferences | null> {
  const { supabase, userId } = await getAuthenticatedClient();
  return getUserPreferencesForUser(supabase, userId);
}

export async function upsertUserPreferences(
  input: UserPreferencesUpsertInput,
): Promise<UserPreferences> {
  const { supabase, userId } = await getAuthenticatedClient();
  return upsertUserPreferencesForUser(supabase, userId, input);
}

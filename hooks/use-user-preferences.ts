"use client";

import { createContext, useContext } from "react";
import type { Locale } from "@/i18n/config";
import type {
  UserPreferencesSyncError,
  UserPreferencesSyncStatus,
} from "@/lib/user-preferences-sync";

export type AuthenticatedUserIdentity = {
  id: string;
  email: string | null;
};

export type UserPreferencesAuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";

export type UserPreferencesContextValue = {
  authStatus: UserPreferencesAuthStatus;
  user: AuthenticatedUserIdentity | null;
  isPreferenceReady: boolean;
  syncStatus: UserPreferencesSyncStatus;
  syncError: UserPreferencesSyncError | null;
  changeLocale: (locale: Locale) => boolean;
  retrySync: () => boolean;
};

export const UserPreferencesContext =
  createContext<UserPreferencesContextValue | null>(null);

export function useOptionalUserPreferences() {
  return useContext(UserPreferencesContext);
}

export function useUserPreferences() {
  const context = useOptionalUserPreferences();

  if (!context) {
    throw new Error(
      "useUserPreferences must be used within UserPreferencesProvider",
    );
  }

  return context;
}

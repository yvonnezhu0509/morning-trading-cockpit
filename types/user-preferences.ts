import type { Locale } from "@/i18n/config";

export type UserPreferenceLocale = Locale;

export type UserPreferences = {
  userId: string;
  locale: UserPreferenceLocale;
  createdAt: string;
  updatedAt: string;
};

export type UserPreferencesUpsertInput = Pick<UserPreferences, "locale">;

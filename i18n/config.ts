export const LOCALE_COOKIE_NAME = "morning-trading-cockpit-locale";
export const LOCALE_STORAGE_KEY = "morning-trading-cockpit-locale";

export const localeRegistry = [
  { code: "en-US", nativeName: "English", htmlLang: "en-US" },
  { code: "zh-CN", nativeName: "简体中文", htmlLang: "zh-CN" },
] as const;

export type Locale = (typeof localeRegistry)[number]["code"];

// Missing and invalid preferences resolve to English for the first-visit experience.
export const DEFAULT_LOCALE: Locale = "en-US";

const supportedLocales = new Set<string>(localeRegistry.map((locale) => locale.code));

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && supportedLocales.has(value);
}

export function getLocaleConfig(locale: Locale) {
  return localeRegistry.find((entry) => entry.code === locale) ?? localeRegistry[0];
}

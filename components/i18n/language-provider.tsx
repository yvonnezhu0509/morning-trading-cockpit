"use client";

import { createContext, useCallback, useEffect, useMemo, useState } from "react";
import {
  getLocaleConfig,
  isLocale,
  LOCALE_COOKIE_NAME,
  LOCALE_STORAGE_KEY,
  type Locale,
} from "@/i18n/config";
import {
  getDictionary,
  translate,
  type Dictionary,
  type TranslationKey,
  type TranslationValues,
} from "@/i18n/get-dictionary";

type LanguageContextValue = {
  locale: Locale;
  dictionary: Dictionary;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey, values?: TranslationValues) => string;
};

export const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({
  initialLocale,
  useStorageFallback,
  children,
}: {
  initialLocale: Locale;
  useStorageFallback: boolean;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  const dictionary = useMemo(() => getDictionary(locale), [locale]);

  const setLocale = useCallback((nextLocale: Locale) => {
    setLocaleState(nextLocale);
    document.documentElement.lang = getLocaleConfig(nextLocale).htmlLang;
    document.cookie = `${LOCALE_COOKIE_NAME}=${encodeURIComponent(nextLocale)}; Path=/; Max-Age=31536000; SameSite=Lax`;

    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, nextLocale);
    } catch {
      // Cookie remains the primary persisted preference.
    }
  }, []);

  useEffect(() => {
    if (!useStorageFallback) {
      return;
    }

    let fallbackTimer: number | undefined;

    try {
      const storedLocale = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (isLocale(storedLocale) && storedLocale !== initialLocale) {
        fallbackTimer = window.setTimeout(() => setLocale(storedLocale), 0);
      }
    } catch {
      // The SSR locale remains authoritative when storage is unavailable.
    }

    return () => {
      if (fallbackTimer !== undefined) {
        window.clearTimeout(fallbackTimer);
      }
    };
  }, [initialLocale, setLocale, useStorageFallback]);

  const t = useCallback(
    (key: TranslationKey, values?: TranslationValues) =>
      translate(dictionary, key, values),
    [dictionary],
  );

  const value = useMemo(
    () => ({ locale, dictionary, setLocale, t }),
    [dictionary, locale, setLocale, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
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
  isLocaleReady: boolean;
  setLocaleLocally: (locale: Locale) => void;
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
  const [isLocaleReady, setIsLocaleReady] = useState(!useStorageFallback);
  const localeWriteVersionRef = useRef(0);
  const dictionary = useMemo(() => getDictionary(locale), [locale]);

  const setLocaleLocally = useCallback((nextLocale: Locale) => {
    localeWriteVersionRef.current += 1;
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
    const writeVersion = localeWriteVersionRef.current;

    try {
      const storedLocale = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      fallbackTimer = window.setTimeout(() => {
        if (
          writeVersion === localeWriteVersionRef.current &&
          isLocale(storedLocale) &&
          storedLocale !== initialLocale
        ) {
          setLocaleLocally(storedLocale);
        }
        setIsLocaleReady(true);
      }, 0);
    } catch {
      // The SSR locale remains authoritative when storage is unavailable.
      fallbackTimer = window.setTimeout(() => setIsLocaleReady(true), 0);
    }

    return () => {
      if (fallbackTimer !== undefined) {
        window.clearTimeout(fallbackTimer);
      }
    };
  }, [initialLocale, setLocaleLocally, useStorageFallback]);

  const t = useCallback(
    (key: TranslationKey, values?: TranslationValues) =>
      translate(dictionary, key, values),
    [dictionary],
  );

  const value = useMemo(
    () => ({ locale, dictionary, isLocaleReady, setLocaleLocally, t }),
    [dictionary, isLocaleReady, locale, setLocaleLocally, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

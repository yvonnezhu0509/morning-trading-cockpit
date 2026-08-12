"use client";

import { Languages } from "lucide-react";
import { useOptionalUserPreferences } from "@/hooks/use-user-preferences";
import { localeRegistry, type Locale } from "@/i18n/config";
import { useTranslation } from "@/hooks/use-translation";

export function LanguageSelector({ collapsed = false }: { collapsed?: boolean }) {
  const { locale, setLocaleLocally, t } = useTranslation();
  const preferences = useOptionalUserPreferences();

  const handleLocaleChange = (nextLocale: Locale) => {
    if (preferences) {
      preferences.changeLocale(nextLocale);
      return;
    }

    if (nextLocale !== locale) {
      setLocaleLocally(nextLocale);
    }
  };

  return (
    <label
      className={`relative flex h-9 items-center rounded-lg border border-slate-200 bg-white text-slate-600 ${
        collapsed ? "w-10 justify-center md:w-full md:justify-start" : "w-fit"
      }`}
    >
      <Languages aria-hidden="true" className="ml-2.5 size-4 shrink-0" strokeWidth={1.8} />
      <span className="sr-only">{t("language.label")}</span>
      <select
        value={locale}
        onChange={(event) => handleLocaleChange(event.target.value as Locale)}
        aria-label={t("language.label")}
        className={`h-full cursor-pointer appearance-none bg-transparent pl-2 pr-7 text-xs font-medium outline-none ${
          collapsed
            ? "absolute inset-0 w-full opacity-0 md:static md:opacity-100"
            : "min-w-28"
        }`}
      >
        {localeRegistry.map((entry) => (
          <option key={entry.code} value={entry.code}>
            {entry.nativeName}
          </option>
        ))}
      </select>
      <span aria-hidden="true" className={`pointer-events-none absolute right-2 text-[9px] ${collapsed ? "hidden md:block" : ""}`}>
        ▾
      </span>
    </label>
  );
}

"use client";

import { Check, CircleAlert, Languages, LoaderCircle } from "lucide-react";
import { useUserPreferences } from "@/hooks/use-user-preferences";
import { useTranslation } from "@/hooks/use-translation";
import type { Locale } from "@/i18n/config";

const localeOptions = [
  { locale: "en-US", labelKey: "settings.language.english" },
  { locale: "zh-CN", labelKey: "settings.language.simplifiedChinese" },
] as const;

export function LanguageSettingsSection() {
  const { locale, t } = useTranslation();
  const {
    authStatus,
    syncStatus,
    syncError,
    changeLocale,
    retrySync,
  } = useUserPreferences();
  const isAuthenticated = authStatus === "authenticated";

  return (
    <section
      aria-labelledby="language-settings-heading"
      className="rounded-2xl border border-slate-200 bg-white"
    >
      <div className="flex items-start gap-3 border-b border-slate-200 px-5 py-5 sm:px-6">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
          <Languages aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <h2
            id="language-settings-heading"
            className="text-base font-semibold text-slate-950"
          >
            {t("settings.language.title")}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {t("settings.language.description")}
          </p>
        </div>
      </div>

      <div className="px-5 py-5 sm:px-6 sm:py-6">
        <fieldset>
          <legend className="sr-only">{t("settings.language.optionsAria")}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {localeOptions.map((option) => {
              const selected = locale === option.locale;

              return (
                <label
                  key={option.locale}
                  className={`relative flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm font-medium transition-colors focus-within:ring-2 focus-within:ring-teal-600 focus-within:ring-offset-2 ${
                    selected
                      ? "border-teal-600 bg-teal-50 text-teal-950"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="settings-locale"
                    value={option.locale}
                    checked={selected}
                    onChange={() => changeLocale(option.locale as Locale)}
                    className="sr-only"
                  />
                  <span>{t(option.labelKey)}</span>
                  <span
                    aria-hidden="true"
                    className={`flex size-5 items-center justify-center rounded-full border ${
                      selected
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-slate-300 bg-white text-transparent"
                    }`}
                  >
                    <Check className="size-3" strokeWidth={2.4} />
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-4 min-h-6" aria-live="polite" aria-atomic="true">
          {isAuthenticated &&
          (syncStatus === "loading" || syncStatus === "syncing") ? (
            <p className="flex items-center gap-2 text-xs leading-5 text-slate-500">
              <LoaderCircle
                aria-hidden="true"
                className="size-3.5 motion-safe:animate-spin"
                strokeWidth={1.9}
              />
              {syncStatus === "loading"
                ? t("settings.language.loading")
                : t("settings.language.saving")}
            </p>
          ) : null}

          {isAuthenticated && syncStatus === "synced" ? (
            <p className="flex items-center gap-2 text-xs leading-5 text-teal-700">
              <Check aria-hidden="true" className="size-3.5" strokeWidth={2} />
              {t("settings.language.saved")}
            </p>
          ) : null}

          {isAuthenticated && syncStatus === "error" ? (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs leading-5 text-amber-700"
            >
              <span className="flex items-center gap-2">
                <CircleAlert
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                  strokeWidth={1.9}
                />
                {syncError === "load"
                  ? t("settings.language.loadFailed")
                  : t("settings.language.syncFailed")}
              </span>
              <button
                type="button"
                onClick={retrySync}
                className="font-semibold text-amber-800 underline decoration-amber-400 underline-offset-2 hover:text-amber-950"
              >
                {t("common.retry")}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

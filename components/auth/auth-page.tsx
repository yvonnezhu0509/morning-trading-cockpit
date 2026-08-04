"use client";

import { useState } from "react";
import { ChartNoAxesCombined, CircleAlert } from "lucide-react";
import { SignInForm } from "@/components/auth/sign-in-form";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { LanguageSelector } from "@/components/i18n/language-selector";
import { useTranslation } from "@/hooks/use-translation";

type AuthMode = "sign-in" | "sign-up";

type AuthPageProps = {
  initialError?: "confirmation_failed";
};

export function AuthPage({ initialError }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const { t } = useTranslation();

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-[#f5f7f8] px-5 py-16 sm:px-8">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <LanguageSelector />
      </div>
      <div className="w-full max-w-[460px]">
        <div className="flex items-center justify-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-teal-700 text-white">
            <ChartNoAxesCombined aria-hidden="true" className="size-[22px]" strokeWidth={1.8} />
          </span>
          <p className="text-xl font-semibold tracking-[-0.025em] text-slate-950">
            Morning Trading Cockpit
          </p>
        </div>

        <section aria-labelledby="auth-heading" className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="text-center">
            <h1 id="auth-heading" className="text-2xl font-semibold tracking-[-0.03em] text-slate-950">
              {t("auth.welcome")}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {t("auth.description")}
            </p>
          </div>

          {initialError === "confirmation_failed" ? (
            <div role="alert" className="mt-6 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
              <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.8} />
              <p>{t("auth.confirmationFailed")}</p>
            </div>
          ) : null}

          <div role="tablist" aria-label={t("auth.tabsAria")} className="mt-7 grid grid-cols-2 border-b border-slate-200">
            <button
              id="sign-in-tab"
              type="button"
              role="tab"
              aria-selected={mode === "sign-in"}
              aria-controls="sign-in-panel"
              onClick={() => setMode("sign-in")}
              className={`border-b-2 px-3 py-3 text-sm font-semibold transition-colors ${
                mode === "sign-in"
                  ? "border-teal-700 text-teal-800"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t("auth.signIn")}
            </button>
            <button
              id="sign-up-tab"
              type="button"
              role="tab"
              aria-selected={mode === "sign-up"}
              aria-controls="sign-up-panel"
              onClick={() => setMode("sign-up")}
              className={`border-b-2 px-3 py-3 text-sm font-semibold transition-colors ${
                mode === "sign-up"
                  ? "border-teal-700 text-teal-800"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t("auth.signUp")}
            </button>
          </div>

          {mode === "sign-in" ? <SignInForm /> : <SignUpForm />}
        </section>

        <p className="mt-5 text-center text-xs leading-5 text-slate-400">
          {t("auth.workspaceTagline")}
        </p>
      </div>
    </main>
  );
}

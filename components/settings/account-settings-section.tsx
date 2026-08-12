"use client";

import { UserRound } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { useUserPreferences } from "@/hooks/use-user-preferences";
import { useTranslation } from "@/hooks/use-translation";

export function AccountSettingsSection() {
  const { t } = useTranslation();
  const { authStatus, user } = useUserPreferences();

  const email =
    authStatus === "loading"
      ? t("settings.account.loading")
      : user?.email ?? t("settings.account.emailUnavailable");

  return (
    <section
      aria-labelledby="account-settings-heading"
      className="rounded-2xl border border-slate-200 bg-white"
    >
      <div className="flex items-start gap-3 border-b border-slate-200 px-5 py-5 sm:px-6">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
          <UserRound aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <h2
            id="account-settings-heading"
            className="text-base font-semibold text-slate-950"
          >
            {t("settings.account.title")}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {t("settings.account.description")}
          </p>
        </div>
      </div>

      <div className="space-y-6 px-5 py-5 sm:px-6 sm:py-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
            {t("settings.account.signedInEmail")}
          </p>
          <p className="mt-2 break-all text-sm font-medium text-slate-900">
            {email}
          </p>
          {authStatus === "error" ? (
            <p role="alert" className="mt-2 text-xs leading-5 text-amber-700">
              {t("settings.account.loadFailed")}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-lg text-sm leading-6 text-slate-500">
            {t("settings.account.workspaceContext")}
          </p>
          <div className="shrink-0">
            <SignOutButton variant="settings" />
          </div>
        </div>
      </div>
    </section>
  );
}

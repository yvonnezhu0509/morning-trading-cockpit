"use client";

import { PageHeader } from "@/components/page-header";
import { AccountSettingsSection } from "@/components/settings/account-settings-section";
import { LanguageSettingsSection } from "@/components/settings/language-settings-section";
import { useTranslation } from "@/hooks/use-translation";

export function SettingsPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />
      <main className="min-w-0 p-5 sm:p-8 lg:p-10">
        <div className="max-w-3xl space-y-6">
          <AccountSettingsSection />
          <LanguageSettingsSection />
        </div>
      </main>
    </>
  );
}

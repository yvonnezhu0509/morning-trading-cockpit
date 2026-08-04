"use client";

import { Construction } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";

type PlaceholderPageProps = {
  titleKey: TranslationKey;
};

export function PlaceholderPage({ titleKey }: PlaceholderPageProps) {
  const { t } = useTranslation();
  const title = t(titleKey);
  return (
    <>
      <PageHeader title={title} />
      <div className="p-5 sm:p-8 lg:p-10">
        <section className="flex min-h-64 items-center rounded-2xl border border-slate-200 bg-white p-7 sm:p-10">
          <div>
            <div className="flex size-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Construction aria-hidden="true" className="size-5" strokeWidth={1.8} />
            </div>
            <h2 className="mt-6 text-lg font-semibold text-slate-950">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">{t("placeholder.message")}</p>
          </div>
        </section>
      </div>
    </>
  );
}

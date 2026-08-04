"use client";

import {
  ArrowRight,
  Bot,
  CircleCheck,
  ClipboardPenLine,
  Inbox,
  ListChecks,
  Plus,
  Sunrise,
} from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";

const workflowSteps = [
  { labelKey: "today.workflow.record", icon: ClipboardPenLine },
  { labelKey: "today.workflow.collect", icon: Inbox },
  { labelKey: "today.workflow.verify", icon: Bot },
  { labelKey: "today.workflow.plan", icon: CircleCheck },
] as const satisfies ReadonlyArray<{ labelKey: TranslationKey; icon: typeof ClipboardPenLine }>;

export default function TodayPage() {
  const { t } = useTranslation();

  return (
    <>
      <PageHeader
        title={t("today.title")}
        description={t("today.description")}
        actions
      />

      <section
        aria-labelledby="welcome-heading"
        className="flex items-start gap-5 border-b border-slate-200 bg-white px-5 py-7 sm:px-8 sm:py-9 lg:px-10"
      >
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 sm:size-14">
          <Sunrise aria-hidden="true" className="size-6 sm:size-7" strokeWidth={1.7} />
        </div>
        <div>
          <h2 id="welcome-heading" className="text-xl font-semibold tracking-[-0.02em] text-slate-950 sm:text-2xl">
            {t("today.welcomeTitle")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-[15px]">
            {t("today.welcomeDescription")}
          </p>
        </div>
      </section>

      <div className="space-y-6 p-5 sm:p-8 lg:p-10">
        <section aria-label={t("today.entriesAria")} className="grid gap-5 xl:grid-cols-2">
          <article className="flex min-h-64 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <div>
              <div className="flex size-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <ClipboardPenLine aria-hidden="true" className="size-5" strokeWidth={1.8} />
              </div>
              <h2 className="mt-6 text-xl font-semibold tracking-[-0.02em] text-slate-950">
                {t("today.personalObservationTitle")}
              </h2>
              <p className="mt-3 max-w-md text-sm leading-6 text-slate-600">
                {t("today.personalObservationDescription")}
              </p>
            </div>
            <button
              type="button"
              className="mt-7 inline-flex w-fit items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
            >
              <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
              {t("today.addFirstObservation")}
            </button>
          </article>

          <article className="flex min-h-64 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
            <div>
              <div className="flex size-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <ListChecks aria-hidden="true" className="size-5" strokeWidth={1.8} />
              </div>
              <h2 className="mt-6 text-xl font-semibold tracking-[-0.02em] text-slate-950">
                {t("today.planTitle")}
              </h2>
              <p className="mt-3 max-w-md text-sm leading-6 text-slate-600">
                {t("today.planDescription")}
              </p>
            </div>
            <div className="mt-7 flex items-center gap-2 text-sm font-medium text-slate-400">
              {t("today.notGenerated")}
              <ArrowRight aria-hidden="true" className="size-4" strokeWidth={1.8} />
            </div>
          </article>
        </section>

        <section aria-labelledby="workflow-heading" className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="workflow-heading" className="text-lg font-semibold tracking-[-0.01em] text-slate-950">
              {t("today.workflowTitle")}
            </h2>
            <p className="hidden text-xs text-slate-400 sm:block">{t("today.workflowSubtitle")}</p>
          </div>
          <ol className="mt-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {workflowSteps.map((step, index) => {
              const Icon = step.icon;
              return (
                <li key={step.labelKey} className="relative flex items-center gap-4 xl:block">
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-teal-100 bg-teal-50 text-teal-700">
                    <Icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
                  </div>
                  <div className="xl:mt-4">
                    <p className="text-xs font-medium uppercase tracking-[0.08em] text-slate-400">
                      {t("common.step", { number: index + 1 })}
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-800">{t(step.labelKey)}</p>
                  </div>
                  {index < workflowSteps.length - 1 ? (
                    <div aria-hidden="true" className="absolute left-16 right-5 top-[22px] hidden h-px bg-slate-200 xl:block" />
                  ) : null}
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </>
  );
}

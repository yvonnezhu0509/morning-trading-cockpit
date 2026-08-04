"use client";

import type { ReactNode } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: boolean;
  action?: ReactNode;
};

export function PageHeader({ title, description, actions = false, action }: PageHeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="flex min-h-32 flex-col justify-center gap-5 border-b border-slate-200 bg-white px-5 py-6 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-10">
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-[28px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 text-sm leading-6 text-slate-500 sm:text-[15px]">{description}</p>
        ) : null}
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
          >
            <RefreshCw aria-hidden="true" className="size-4" strokeWidth={1.8} />
            {t("today.reanalyze")}
          </button>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            {t("today.addObservation")}
          </button>
        </div>
      ) : (
        action
      )}
    </header>
  );
}

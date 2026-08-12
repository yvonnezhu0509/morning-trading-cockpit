"use client";

import { BookOpen, Plus } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

export function PlaybookEmptyState({ onAdd }: { onAdd: () => void }) {
  const { t } = useTranslation();

  return (
    <section className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center sm:px-10">
      <span className="mx-auto flex size-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
        <BookOpen aria-hidden="true" className="size-5" strokeWidth={1.8} />
      </span>
      <h2 className="mt-5 text-lg font-semibold text-slate-950">
        {t("playbook.empty.title")}
      </h2>
      <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
        {t("playbook.empty.description")}
      </p>
      <button
        type="button"
        onClick={onAdd}
        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
      >
        <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
        {t("playbook.empty.action")}
      </button>
    </section>
  );
}

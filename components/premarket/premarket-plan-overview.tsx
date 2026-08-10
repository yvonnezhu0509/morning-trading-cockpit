"use client";

import { useState } from "react";
import { LoaderCircle, Save } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { ERROR_TRANSLATION_KEYS, type AppErrorCode } from "@/lib/app-errors";
import { linesToValues, valuesToLines } from "@/lib/premarket-plan";
import type { PremarketPlan, PremarketPlanOverviewInput } from "@/types/premarket-plan";

export type PremarketSaveResult = { success: true } | { success: false; errorCode: AppErrorCode };

type Props = {
  plan: PremarketPlan;
  initialValues?: PremarketPlanOverviewInput;
  aiApplied?: boolean;
  onValuesChange?: (input: PremarketPlanOverviewInput) => void;
  onSave: (input: PremarketPlanOverviewInput) => Promise<PremarketSaveResult>;
};

export function PremarketPlanOverview({ plan, initialValues = plan, aiApplied = false, onValuesChange, onSave }: Props) {
  const { t } = useTranslation();
  const [marketRegime, setMarketRegime] = useState(initialValues.marketRegime);
  const [marketSummary, setMarketSummary] = useState(initialValues.marketSummary);
  const [focusThemes, setFocusThemes] = useState(() => valuesToLines(initialValues.focusThemes));
  const [keyRisks, setKeyRisks] = useState(() => valuesToLines(initialValues.keyRisks));
  const [isSaving, setIsSaving] = useState(false);
  const [errorCode, setErrorCode] = useState<AppErrorCode>();
  const [isSaved, setIsSaved] = useState(false);
  const frozen = plan.status === "frozen";

  function reportValues(values: Partial<PremarketPlanOverviewInput>) {
    onValuesChange?.({
      marketRegime,
      marketSummary,
      focusThemes: linesToValues(focusThemes),
      keyRisks: linesToValues(keyRisks),
      ...values,
    });
    setIsSaved(false);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || frozen) return;
    setIsSaving(true);
    setErrorCode(undefined);
    setIsSaved(false);
    const result = await onSave({
      marketRegime,
      marketSummary,
      focusThemes: linesToValues(focusThemes),
      keyRisks: linesToValues(keyRisks),
    });
    if (result.success) {
      setIsSaved(true);
    } else {
      setErrorCode(result.errorCode);
    }
    setIsSaving(false);
  }

  const inputClass = "mt-2 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50 disabled:text-slate-500";

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-950">{t("premarket.overview.title")}</h2>
        <p className="mt-1 text-sm leading-6 text-slate-500">{t("premarket.overview.description")}</p>
      </div>
      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        <div className="grid gap-5 lg:grid-cols-2">
          <label className="block text-sm font-medium text-slate-700">
            {t("premarket.overview.marketRegime")}
            <input className={inputClass} value={marketRegime} onChange={(event) => { setMarketRegime(event.target.value); reportValues({ marketRegime: event.target.value }); }} placeholder={t("premarket.overview.marketRegimePlaceholder")} disabled={frozen || isSaving} />
          </label>
          <label className="block text-sm font-medium text-slate-700 lg:row-span-2">
            {t("premarket.overview.marketSummary")}
            <textarea className={`${inputClass} min-h-32 resize-y`} value={marketSummary} onChange={(event) => { setMarketSummary(event.target.value); reportValues({ marketSummary: event.target.value }); }} placeholder={t("premarket.overview.marketSummaryPlaceholder")} disabled={frozen || isSaving} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            {t("premarket.overview.focusThemes")}
            <textarea className={`${inputClass} min-h-24 resize-y`} value={focusThemes} onChange={(event) => { setFocusThemes(event.target.value); reportValues({ focusThemes: linesToValues(event.target.value) }); }} disabled={frozen || isSaving} />
            <span className="mt-1 block text-xs font-normal text-slate-500">{t("premarket.overview.focusThemesHelp")}</span>
          </label>
          <label className="block text-sm font-medium text-slate-700 lg:col-start-2">
            {t("premarket.overview.keyRisks")}
            <textarea className={`${inputClass} min-h-24 resize-y`} value={keyRisks} onChange={(event) => { setKeyRisks(event.target.value); reportValues({ keyRisks: linesToValues(event.target.value) }); }} disabled={frozen || isSaving} />
            <span className="mt-1 block text-xs font-normal text-slate-500">{t("premarket.overview.keyRisksHelp")}</span>
          </label>
        </div>
        {aiApplied ? <p role="status" className="rounded-lg bg-teal-50 px-3 py-2 text-sm font-medium text-teal-800">{t("premarket.ai.appliedToForm")}</p> : null}
        {!frozen ? (
          <div>
            <button type="submit" disabled={isSaving} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">
              {isSaving ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
              {t(isSaving ? "common.saving" : "premarket.overview.save")}
            </button>
            {isSaved ? <p role="status" className="mt-3 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-800">{t("premarket.notice.overviewSaved")}</p> : null}
            {errorCode ? <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{t(ERROR_TRANSLATION_KEYS[errorCode])}</p> : null}
          </div>
        ) : null}
      </form>
    </section>
  );
}

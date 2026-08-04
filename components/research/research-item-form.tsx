"use client";

import { useState } from "react";
import { LoaderCircle, RotateCcw, Save } from "lucide-react";
import {
  normalizeTickers,
  RESEARCH_DIRECTION_OPTIONS,
  RESEARCH_SECTOR_OPTIONS,
  RESEARCH_TYPE_OPTIONS,
} from "@/lib/research-items";
import type {
  ResearchConfidence,
  ResearchDirection,
  ResearchItemInput,
  ResearchItemType,
  ResearchSector,
} from "@/types/research";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";

type ResearchItemFormProps = {
  onSave: (input: ResearchItemInput) => Promise<boolean>;
  isSaving: boolean;
};

type FormValues = {
  title: string;
  content: string;
  itemType: ResearchItemType;
  tickers: string;
  sector: ResearchSector;
  direction: ResearchDirection;
  confidence: ResearchConfidence;
  sourceName: string;
  sourceUrl: string;
  aiQuestion: string;
};

type FormErrors = Partial<Record<"title" | "content" | "sourceUrl", TranslationKey>>;

const inputClassName =
  "mt-2 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

const initialFormValues: FormValues = {
  title: "",
  content: "",
  itemType: "user-observation",
  tickers: "",
  sector: "macro-market",
  direction: "unclear",
  confidence: 1,
  sourceName: "",
  sourceUrl: "",
  aiQuestion: "",
};

export function ResearchItemForm({ onSave, isSaving }: ResearchItemFormProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState<FormValues>(initialFormValues);
  const [errors, setErrors] = useState<FormErrors>({});

  const updateValue = <Key extends keyof FormValues>(key: Key, value: FormValues[Key]) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (key === "title" || key === "content" || key === "sourceUrl") {
      setErrors((current) => ({ ...current, [key]: undefined }));
    }
  };

  const resetForm = () => {
    setValues(initialFormValues);
    setErrors({});
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSaving) {
      return;
    }

    const nextErrors: FormErrors = {};
    if (!values.title.trim()) {
      nextErrors.title = "research.form.error.titleRequired";
    }
    if (!values.content.trim()) {
      nextErrors.content = "research.form.error.contentRequired";
    }
    if (values.sourceUrl.trim()) {
      try {
        const sourceUrl = new URL(values.sourceUrl.trim());
        if (sourceUrl.protocol !== "http:" && sourceUrl.protocol !== "https:") {
          nextErrors.sourceUrl = "research.form.error.urlProtocol";
        }
      } catch {
        nextErrors.sourceUrl = "research.form.error.urlInvalid";
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      const firstInvalidId = nextErrors.title
        ? "research-item-title"
        : nextErrors.content
          ? "research-item-content"
          : "research-item-source-url";
      document.getElementById(firstInvalidId)?.focus();
      return;
    }

    const didSave = await onSave({
      title: values.title.trim(),
      content: values.content.trim(),
      itemType: values.itemType,
      tickers: normalizeTickers(values.tickers),
      sector: values.sector,
      direction: values.direction,
      confidence: values.confidence,
      sourceName: values.sourceName.trim(),
      sourceUrl: values.sourceUrl.trim(),
      aiQuestion: values.aiQuestion.trim(),
    });

    if (didSave) {
      resetForm();
    }
  };

  return (
    <section aria-labelledby="add-observation-heading" className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 pb-5">
        <div>
          <h2 id="add-observation-heading" className="text-lg font-semibold tracking-[-0.02em] text-slate-950">
            {t("research.addObservation")}
          </h2>
          <p className="mt-1 text-sm text-slate-500">{t("research.form.subtitle")}</p>
        </div>
        <p className="text-xs text-slate-400">{t("research.form.requiredHelp")}</p>
      </div>

      <form className="mt-6" onSubmit={handleSubmit} noValidate aria-busy={isSaving}>
        <fieldset disabled={isSaving} className="contents">
          <legend className="sr-only">{t("research.form.legend")}</legend>
          <div className="grid gap-x-6 gap-y-5 lg:grid-cols-2">
          <div>
            <label htmlFor="research-item-title" className="text-sm font-medium text-slate-800">
              {t("research.form.title")} <span aria-hidden="true" className="text-teal-700">*</span>
            </label>
            <input
              id="research-item-title"
              name="title"
              type="text"
              required
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? "research-item-title-error" : undefined}
              value={values.title}
              onChange={(event) => updateValue("title", event.target.value)}
              placeholder={t("research.form.titlePlaceholder")}
              className={`${inputClassName} ${errors.title ? "border-amber-500 focus:border-amber-500 focus:ring-amber-100" : ""}`}
            />
            {errors.title ? (
              <p id="research-item-title-error" className="mt-1.5 text-xs text-amber-700">
                {t(errors.title)}
              </p>
            ) : null}
          </div>

          <div className="lg:row-span-2">
            <label htmlFor="research-item-content" className="text-sm font-medium text-slate-800">
              {t("research.form.content")} <span aria-hidden="true" className="text-teal-700">*</span>
            </label>
            <textarea
              id="research-item-content"
              name="content"
              required
              rows={6}
              aria-invalid={Boolean(errors.content)}
              aria-describedby={errors.content ? "research-item-content-error" : undefined}
              value={values.content}
              onChange={(event) => updateValue("content", event.target.value)}
              placeholder={t("research.form.contentPlaceholder")}
              className={`${inputClassName} min-h-40 resize-y ${errors.content ? "border-amber-500 focus:border-amber-500 focus:ring-amber-100" : ""}`}
            />
            {errors.content ? (
              <p id="research-item-content-error" className="mt-1.5 text-xs text-amber-700">
                {t(errors.content)}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="research-item-type" className="text-sm font-medium text-slate-800">
              {t("research.form.type")}
            </label>
            <select
              id="research-item-type"
              name="itemType"
              value={values.itemType}
              onChange={(event) => updateValue("itemType", event.target.value as ResearchItemType)}
              className={inputClassName}
            >
              {RESEARCH_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="research-item-tickers" className="text-sm font-medium text-slate-800">
              {t("research.form.tickers")}
            </label>
            <input
              id="research-item-tickers"
              name="tickers"
              type="text"
              autoCapitalize="characters"
              value={values.tickers}
              onChange={(event) => updateValue("tickers", event.target.value)}
              placeholder="MU, WDC, SNDK, NVDA"
              className={inputClassName}
            />
            <p className="mt-1.5 text-xs text-slate-400">{t("research.form.tickersHelp")}</p>
          </div>

          <div>
            <label htmlFor="research-item-sector" className="text-sm font-medium text-slate-800">
              {t("research.form.sector")}
            </label>
            <select
              id="research-item-sector"
              name="sector"
              value={values.sector}
              onChange={(event) => updateValue("sector", event.target.value as ResearchSector)}
              className={inputClassName}
            >
              {RESEARCH_SECTOR_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="research-item-direction" className="text-sm font-medium text-slate-800">
              {t("research.form.direction")}
            </label>
            <select
              id="research-item-direction"
              name="direction"
              value={values.direction}
              onChange={(event) => updateValue("direction", event.target.value as ResearchDirection)}
              className={inputClassName}
            >
              {RESEARCH_DIRECTION_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t(option.labelKey)}
                </option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="text-sm font-medium text-slate-800">{t("research.form.confidence")}</legend>
            <div className="mt-2 grid grid-cols-5 overflow-hidden rounded-lg border border-slate-200" aria-label={t("research.form.confidenceAria")}>
              {([1, 2, 3, 4, 5] as const).map((confidence) => (
                <label key={confidence} className="group cursor-pointer border-r border-slate-200 last:border-r-0">
                  <input
                    className="peer sr-only"
                    type="radio"
                    name="confidence"
                    value={confidence}
                    checked={values.confidence === confidence}
                    onChange={() => updateValue("confidence", confidence)}
                  />
                  <span className="flex h-10 items-center justify-center text-sm text-slate-600 transition-colors group-hover:bg-slate-50 peer-checked:bg-teal-50 peer-checked:font-semibold peer-checked:text-teal-800 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[-2px] peer-focus-visible:outline-teal-600">
                    {confidence}
                  </span>
                </label>
              ))}
            </div>
            <p className="mt-1.5 text-xs leading-5 text-slate-400">
              {t("research.form.confidenceHelp")}
            </p>
          </fieldset>

          <div>
            <label htmlFor="research-item-source-name" className="text-sm font-medium text-slate-800">
              {t("research.form.sourceName")} <span className="font-normal text-slate-400">{t("common.optional")}</span>
            </label>
            <input
              id="research-item-source-name"
              name="sourceName"
              type="text"
              value={values.sourceName}
              onChange={(event) => updateValue("sourceName", event.target.value)}
              placeholder={t("research.form.sourceNamePlaceholder")}
              className={inputClassName}
            />
          </div>

          <div>
            <label htmlFor="research-item-source-url" className="text-sm font-medium text-slate-800">
              {t("research.form.sourceUrl")} <span className="font-normal text-slate-400">{t("common.optional")}</span>
            </label>
            <input
              id="research-item-source-url"
              name="sourceUrl"
              type="url"
              aria-invalid={Boolean(errors.sourceUrl)}
              aria-describedby={errors.sourceUrl ? "research-item-source-url-error" : undefined}
              value={values.sourceUrl}
              onChange={(event) => updateValue("sourceUrl", event.target.value)}
              placeholder="https://"
              className={`${inputClassName} ${errors.sourceUrl ? "border-amber-500 focus:border-amber-500 focus:ring-amber-100" : ""}`}
            />
            {errors.sourceUrl ? (
              <p id="research-item-source-url-error" className="mt-1.5 text-xs text-amber-700">
                {t(errors.sourceUrl)}
              </p>
            ) : null}
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="research-item-ai-verification" className="text-sm font-medium text-slate-800">
              {t("research.form.aiQuestion")} <span className="font-normal text-slate-400">{t("common.optional")}</span>
            </label>
            <textarea
              id="research-item-ai-verification"
              name="aiQuestion"
              rows={4}
              value={values.aiQuestion}
              onChange={(event) => updateValue("aiQuestion", event.target.value)}
              placeholder={t("research.form.aiQuestionPlaceholder")}
              className={`${inputClassName} resize-y`}
            />
          </div>
          </div>
        </fieldset>

        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={resetForm}
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.8} />
            {t("common.clear")}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={1.8} />
            ) : (
              <Save aria-hidden="true" className="size-4" strokeWidth={1.8} />
            )}
            {isSaving ? t("common.saving") : t("research.form.save")}
          </button>
        </div>
      </form>
    </section>
  );
}

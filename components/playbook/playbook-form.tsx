"use client";

import { useState } from "react";
import { LoaderCircle, Plus, Save, X } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey, TranslationValues } from "@/i18n/get-dictionary";
import {
  normalizePlaybookInput,
  normalizePlaybookRuleList,
  PLAYBOOK_CATEGORY_MAX_LENGTH,
  PLAYBOOK_DESCRIPTION_MAX_LENGTH,
  PLAYBOOK_NAME_MAX_LENGTH,
  PLAYBOOK_RULE_MAX_LENGTH,
  PlaybookValidationError,
  type PlaybookValidationErrorCode,
} from "@/lib/playbook";
import type {
  Playbook,
  PlaybookCreateInput,
  PlaybookDirection,
  PlaybookUpdateInput,
} from "@/types/playbook";

type MessageDescriptor = {
  key: TranslationKey;
  values?: TranslationValues;
};

export type PlaybookFormResult =
  | { success: true }
  | { success: false; error: MessageDescriptor };

type PlaybookFormProps = {
  mode: "create" | "edit";
  initialPlaybook?: Playbook;
  isSaving: boolean;
  onSubmit: (
    input: PlaybookCreateInput | PlaybookUpdateInput,
  ) => Promise<PlaybookFormResult>;
  onCancel: () => void;
};

type FormValues = {
  name: string;
  category: string;
  direction: PlaybookDirection;
  active: boolean;
  description: string;
  marketConditions: string;
  entryCriteria: string;
  invalidationConditions: string;
  managementRules: string;
  riskRules: string;
  mistakesToAvoid: string;
};

type ErrorField = "name" | "category" | "description";
type FormErrors = Partial<Record<ErrorField, MessageDescriptor>>;

const inputClassName =
  "mt-2 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:cursor-not-allowed disabled:bg-slate-50";
const textareaClassName = `${inputClassName} resize-y leading-6`;

function getInitialValues(playbook?: Playbook): FormValues {
  if (!playbook) {
    return {
      name: "",
      category: "",
      direction: "both",
      active: true,
      description: "",
      marketConditions: "",
      entryCriteria: "",
      invalidationConditions: "",
      managementRules: "",
      riskRules: "",
      mistakesToAvoid: "",
    };
  }

  return {
    name: playbook.name,
    category: playbook.category ?? "",
    direction: playbook.direction,
    active: playbook.active,
    description: playbook.description,
    marketConditions: playbook.marketConditions ?? "",
    entryCriteria: playbook.entryCriteria.join("\n"),
    invalidationConditions: playbook.invalidationConditions.join("\n"),
    managementRules: playbook.managementRules.join("\n"),
    riskRules: playbook.riskRules.join("\n"),
    mistakesToAvoid: playbook.mistakesToAvoid.join("\n"),
  };
}

function validationErrorToFields(
  code: PlaybookValidationErrorCode,
): FormErrors {
  switch (code) {
    case "INVALID_NAME":
      return { name: { key: "playbook.validation.nameRequired" } };
    case "NAME_TOO_LONG":
      return {
        name: {
          key: "playbook.validation.nameTooLong",
          values: { max: PLAYBOOK_NAME_MAX_LENGTH },
        },
      };
    case "INVALID_DESCRIPTION":
      return { description: { key: "playbook.validation.descriptionRequired" } };
    case "DESCRIPTION_TOO_LONG":
      return {
        description: {
          key: "playbook.validation.descriptionTooLong",
          values: { max: PLAYBOOK_DESCRIPTION_MAX_LENGTH },
        },
      };
    case "INVALID_CATEGORY":
      return { category: { key: "playbook.validation.categoryInvalid" } };
    case "CATEGORY_TOO_LONG":
      return {
        category: {
          key: "playbook.validation.categoryTooLong",
          values: { max: PLAYBOOK_CATEGORY_MAX_LENGTH },
        },
      };
    case "INVALID_DIRECTION":
    case "INVALID_ACTIVE":
    case "INVALID_RULE_LIST":
    case "RULE_TOO_LONG":
      return {};
  }
}

function invalidClassName(hasError: boolean): string {
  return hasError
    ? "border-amber-500 focus:border-amber-500 focus:ring-amber-100"
    : "";
}

export function PlaybookForm({
  mode,
  initialPlaybook,
  isSaving,
  onSubmit,
  onCancel,
}: PlaybookFormProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState<FormValues>(() =>
    getInitialValues(initialPlaybook),
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<MessageDescriptor>();

  const updateValue = <Key extends keyof FormValues>(
    key: Key,
    value: FormValues[Key],
  ) => {
    setValues((current) => ({ ...current, [key]: value }));
    setSubmitError(undefined);
    if (key === "name" || key === "category" || key === "description") {
      setErrors((current) => ({ ...current, [key]: undefined }));
    }
  };

  const focusFirstError = (nextErrors: FormErrors) => {
    const field = (["name", "category", "description"] as const).find(
      (candidate) => nextErrors[candidate],
    );
    if (field) document.getElementById(`playbook-${field}`)?.focus();
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;

    setSubmitError(undefined);
    setErrors({});

    let input: PlaybookCreateInput;
    try {
      input = normalizePlaybookInput({
        name: values.name,
        category: values.category,
        direction: values.direction,
        active: values.active,
        description: values.description,
        marketConditions: values.marketConditions,
        entryCriteria: normalizePlaybookRuleList(values.entryCriteria),
        invalidationConditions: normalizePlaybookRuleList(
          values.invalidationConditions,
        ),
        managementRules: normalizePlaybookRuleList(values.managementRules),
        riskRules: normalizePlaybookRuleList(values.riskRules),
        mistakesToAvoid: normalizePlaybookRuleList(values.mistakesToAvoid),
      });
    } catch (error) {
      if (error instanceof PlaybookValidationError) {
        const nextErrors = validationErrorToFields(error.code);
        setErrors(nextErrors);
        focusFirstError(nextErrors);
        if (Object.keys(nextErrors).length === 0) {
          setSubmitError({
            key:
              error.code === "RULE_TOO_LONG"
                ? "playbook.validation.ruleTooLong"
                : "playbook.validation.invalidInput",
            values: { max: PLAYBOOK_RULE_MAX_LENGTH },
          });
        }
        return;
      }
      throw error;
    }

    const result = await onSubmit(input);
    if (!result.success) setSubmitError(result.error);
  };

  return (
    <section
      id="playbook-form"
      aria-labelledby="playbook-form-title"
      className="scroll-mt-5 rounded-2xl border border-slate-200 bg-white"
    >
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
        <div>
          <h2 id="playbook-form-title" className="text-lg font-semibold text-slate-950">
            {t(
              mode === "create"
                ? "playbook.form.addTitle"
                : "playbook.form.editTitle",
              initialPlaybook ? { name: initialPlaybook.name } : undefined,
            )}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {t(
              mode === "create"
                ? "playbook.form.createDescription"
                : "playbook.form.editDescription",
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          aria-label={t("playbook.form.closeAria")}
          className="shrink-0 rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
        >
          <X aria-hidden="true" className="size-5" strokeWidth={1.8} />
        </button>
      </header>

      <form onSubmit={handleSubmit} noValidate className="space-y-7 p-5 sm:p-6">
        <fieldset disabled={isSaving} className="space-y-7 disabled:opacity-75">
          <section aria-labelledby="playbook-identity-heading" className="space-y-4">
            <div>
              <h3 id="playbook-identity-heading" className="text-sm font-semibold text-slate-950">
                {t("playbook.form.identity")}
              </h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                {t("playbook.form.identityHelp")}
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                {t("playbook.field.name")} <span aria-hidden="true" className="text-teal-700">*</span>
                <input
                  id="playbook-name"
                  type="text"
                  value={values.name}
                  onChange={(event) => updateValue("name", event.target.value)}
                  maxLength={PLAYBOOK_NAME_MAX_LENGTH}
                  required
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "playbook-name-error" : undefined}
                  placeholder={t("playbook.form.namePlaceholder")}
                  className={`${inputClassName} ${invalidClassName(Boolean(errors.name))}`}
                />
                {errors.name ? (
                  <span id="playbook-name-error" className="mt-1.5 block text-xs text-amber-700">
                    {t(errors.name.key, errors.name.values)}
                  </span>
                ) : null}
              </label>

              <label className="text-sm font-medium text-slate-700">
                {t("playbook.field.category")} {t("common.optional")}
                <input
                  id="playbook-category"
                  type="text"
                  value={values.category}
                  onChange={(event) => updateValue("category", event.target.value)}
                  maxLength={PLAYBOOK_CATEGORY_MAX_LENGTH}
                  aria-invalid={Boolean(errors.category)}
                  aria-describedby={errors.category ? "playbook-category-error" : undefined}
                  placeholder={t("playbook.form.categoryPlaceholder")}
                  className={`${inputClassName} ${invalidClassName(Boolean(errors.category))}`}
                />
                {errors.category ? (
                  <span id="playbook-category-error" className="mt-1.5 block text-xs text-amber-700">
                    {t(errors.category.key, errors.category.values)}
                  </span>
                ) : null}
              </label>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(220px,.55fr)]">
              <fieldset>
                <legend className="text-sm font-medium text-slate-700">
                  {t("playbook.field.direction")}
                </legend>
                <div className="mt-2 grid grid-cols-3 rounded-lg border border-slate-200 bg-slate-50 p-1">
                  {(["long", "short", "both"] as const).map((direction) => (
                    <label key={direction} className="cursor-pointer">
                      <input
                        type="radio"
                        name="playbook-direction"
                        value={direction}
                        checked={values.direction === direction}
                        onChange={() => updateValue("direction", direction)}
                        className="peer sr-only"
                      />
                      <span className="flex min-h-9 items-center justify-center rounded-md px-2 text-sm font-medium text-slate-600 transition-colors peer-checked:bg-white peer-checked:text-teal-800 peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600 peer-focus-visible:ring-offset-1">
                        {t(`playbook.direction.${direction}`)}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="flex min-h-[68px] items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3">
                <span>
                  <span className="block text-sm font-medium text-slate-700">
                    {t("playbook.field.active")}
                  </span>
                  <span className="mt-0.5 block text-xs leading-5 text-slate-500">
                    {t("playbook.form.activeHelp")}
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={values.active}
                  onChange={(event) => updateValue("active", event.target.checked)}
                  className="size-4 shrink-0 accent-teal-700"
                />
              </label>
            </div>

            <label className="block text-sm font-medium text-slate-700">
              {t("playbook.field.description")} <span aria-hidden="true" className="text-teal-700">*</span>
              <textarea
                id="playbook-description"
                value={values.description}
                onChange={(event) => updateValue("description", event.target.value)}
                maxLength={PLAYBOOK_DESCRIPTION_MAX_LENGTH}
                required
                rows={3}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? "playbook-description-error" : undefined}
                placeholder={t("playbook.form.descriptionPlaceholder")}
                className={`${textareaClassName} min-h-24 ${invalidClassName(Boolean(errors.description))}`}
              />
              {errors.description ? (
                <span id="playbook-description-error" className="mt-1.5 block text-xs text-amber-700">
                  {t(errors.description.key, errors.description.values)}
                </span>
              ) : null}
            </label>
          </section>

          <section aria-labelledby="playbook-process-heading" className="space-y-4 border-t border-slate-100 pt-6">
            <div>
              <h3 id="playbook-process-heading" className="text-sm font-semibold text-slate-950">
                {t("playbook.form.process")}
              </h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                {t("playbook.form.processHelp")}
              </p>
            </div>

            <label className="block text-sm font-medium text-slate-700">
              {t("playbook.field.marketConditions")} {t("common.optional")}
              <textarea
                value={values.marketConditions}
                onChange={(event) => updateValue("marketConditions", event.target.value)}
                rows={3}
                placeholder={t("playbook.form.marketConditionsPlaceholder")}
                className={`${textareaClassName} min-h-24`}
              />
            </label>

            <div className="grid gap-4 xl:grid-cols-2">
              <RuleTextarea
                label={t("playbook.field.entryCriteria")}
                value={values.entryCriteria}
                onChange={(value) => updateValue("entryCriteria", value)}
                placeholder={t("playbook.form.entryCriteriaPlaceholder")}
              />
              <RuleTextarea
                label={t("playbook.field.invalidationConditions")}
                value={values.invalidationConditions}
                onChange={(value) => updateValue("invalidationConditions", value)}
                placeholder={t("playbook.form.invalidationPlaceholder")}
              />
              <RuleTextarea
                label={t("playbook.field.managementRules")}
                value={values.managementRules}
                onChange={(value) => updateValue("managementRules", value)}
                placeholder={t("playbook.form.managementPlaceholder")}
              />
              <RuleTextarea
                label={t("playbook.field.riskRules")}
                value={values.riskRules}
                onChange={(value) => updateValue("riskRules", value)}
                placeholder={t("playbook.form.riskPlaceholder")}
              />
              <RuleTextarea
                label={t("playbook.field.mistakesToAvoid")}
                value={values.mistakesToAvoid}
                onChange={(value) => updateValue("mistakesToAvoid", value)}
                placeholder={t("playbook.form.mistakesPlaceholder")}
                className="xl:col-span-2"
              />
            </div>
          </section>
        </fieldset>

        {submitError ? (
          <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {t(submitError.key, submitError.values)}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={1.8} />
            ) : mode === "create" ? (
              <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            ) : (
              <Save aria-hidden="true" className="size-4" strokeWidth={1.8} />
            )}
            {isSaving
              ? t("common.saving")
              : t(
                  mode === "create"
                    ? "playbook.addPlaybook"
                    : "playbook.form.saveChanges",
                )}
          </button>
        </div>
      </form>
    </section>
  );
}

function RuleTextarea({
  label,
  value,
  onChange,
  placeholder,
  className = "",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  const { t } = useTranslation();

  return (
    <label className={`block text-sm font-medium text-slate-700 ${className}`}>
      {label} {t("common.optional")}
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={4}
        placeholder={placeholder}
        className={`${textareaClassName} min-h-28`}
      />
      <span className="mt-1.5 block text-xs font-normal text-slate-500">
        {t("playbook.form.oneRulePerLine")}
      </span>
    </label>
  );
}

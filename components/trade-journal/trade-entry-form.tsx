"use client";

import { useState } from "react";
import { LoaderCircle, Plus, Save, X } from "lucide-react";
import Link from "next/link";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";
import { ERROR_TRANSLATION_KEYS, type AppErrorCode } from "@/lib/app-errors";
import {
  deriveTradeStatus,
  normalizeTradeJournalInput,
  normalizeTradeTicker,
  TradeJournalValidationError,
  type TradeJournalValidationErrorCode,
} from "@/lib/trade-journal";
import { getTradeJournalPlaybookOptions } from "@/lib/trade-journal-playbook";
import type { Playbook } from "@/types/playbook";
import type {
  CreateTradeJournalEntryInput,
  TradeDirection,
  TradeJournalEntry,
  TradeStatus,
  UpdateTradeJournalEntryInput,
} from "@/types/trade-journal";

export type TradeEntryFormResult =
  | { success: true }
  | { success: false; errorCode: AppErrorCode };

type TradeEntryFormProps = {
  mode: "create" | "edit";
  initialTradeDate: string;
  initialEntry?: TradeJournalEntry;
  playbooks: readonly Playbook[];
  playbooksUnavailable: boolean;
  isSubmitting: boolean;
  onSubmit: (
    input: CreateTradeJournalEntryInput | UpdateTradeJournalEntryInput,
  ) => Promise<TradeEntryFormResult>;
  onCancel: () => void;
};

type FormValues = {
  tradeDate: string;
  ticker: string;
  direction: TradeDirection;
  status: TradeStatus;
  entryPrice: string;
  quantity: string;
  exitDate: string;
  exitPrice: string;
  playbookId: string;
  thesis: string;
  entryReason: string;
  exitReason: string;
  whatWentWell: string;
  whatWentWrong: string;
  lesson: string;
};

type ErrorField =
  | "tradeDate"
  | "ticker"
  | "entryPrice"
  | "quantity"
  | "exitDate"
  | "exitPrice";

type FormErrors = Partial<Record<ErrorField, TranslationKey>>;

const inputClassName =
  "mt-2 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:cursor-not-allowed disabled:bg-slate-50";
const narrativeClassName = `${inputClassName} min-h-24 resize-y leading-6`;

const fieldIdByName: Record<ErrorField, string> = {
  tradeDate: "trade-journal-trade-date",
  ticker: "trade-journal-ticker",
  entryPrice: "trade-journal-entry-price",
  quantity: "trade-journal-quantity",
  exitDate: "trade-journal-exit-date",
  exitPrice: "trade-journal-exit-price",
};

function getInitialValues(
  initialTradeDate: string,
  entry?: TradeJournalEntry,
): FormValues {
  if (!entry) {
    return {
      tradeDate: initialTradeDate,
      ticker: "",
      direction: "long",
      status: "open",
      entryPrice: "",
      quantity: "",
      exitDate: "",
      exitPrice: "",
      playbookId: "",
      thesis: "",
      entryReason: "",
      exitReason: "",
      whatWentWell: "",
      whatWentWrong: "",
      lesson: "",
    };
  }

  return {
    tradeDate: entry.tradeDate,
    ticker: entry.ticker,
    direction: entry.direction,
    status: deriveTradeStatus(entry),
    entryPrice: String(entry.entryPrice),
    quantity: String(entry.quantity),
    exitDate: entry.exitDate ?? "",
    exitPrice: entry.exitPrice === null ? "" : String(entry.exitPrice),
    playbookId: entry.playbookId ?? "",
    thesis: entry.thesis ?? "",
    entryReason: entry.entryReason ?? "",
    exitReason: entry.exitReason ?? "",
    whatWentWell: entry.whatWentWell ?? "",
    whatWentWrong: entry.whatWentWrong ?? "",
    lesson: entry.lesson ?? "",
  };
}

function validationErrorToFields(
  code: TradeJournalValidationErrorCode,
): FormErrors {
  switch (code) {
    case "INVALID_TRADE_DATE":
      return { tradeDate: "tradeJournal.validation.tradeDate" };
    case "INVALID_TICKER":
      return { ticker: "tradeJournal.validation.ticker" };
    case "INVALID_ENTRY_PRICE":
      return { entryPrice: "tradeJournal.validation.entryPrice" };
    case "INVALID_QUANTITY":
      return { quantity: "tradeJournal.validation.quantity" };
    case "INCOMPLETE_EXIT":
      return {
        exitDate: "tradeJournal.validation.exitRequired",
        exitPrice: "tradeJournal.validation.exitRequired",
      };
    case "INVALID_EXIT_DATE":
      return { exitDate: "tradeJournal.validation.exitDate" };
    case "INVALID_EXIT_PRICE":
      return { exitPrice: "tradeJournal.validation.exitPrice" };
    case "EXIT_BEFORE_TRADE_DATE":
      return { exitDate: "tradeJournal.validation.exitBeforeTrade" };
    case "INVALID_DIRECTION":
    case "INVALID_PLAYBOOK_ID":
      return {};
  }
}

function invalidClassName(hasError: boolean): string {
  return hasError
    ? "border-amber-500 focus:border-amber-500 focus:ring-amber-100"
    : "";
}

export function TradeEntryForm({
  mode,
  initialTradeDate,
  initialEntry,
  playbooks,
  playbooksUnavailable,
  isSubmitting,
  onSubmit,
  onCancel,
}: TradeEntryFormProps) {
  const { t } = useTranslation();
  const [values, setValues] = useState<FormValues>(() =>
    getInitialValues(initialTradeDate, initialEntry),
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitErrorCode, setSubmitErrorCode] = useState<AppErrorCode>();
  const playbookOptions = getTradeJournalPlaybookOptions(
    playbooks,
    initialEntry?.playbookSnapshot,
  );

  const updateValue = <Key extends keyof FormValues>(
    key: Key,
    value: FormValues[Key],
  ) => {
    setValues((current) => ({ ...current, [key]: value }));
    setSubmitErrorCode(undefined);
    if (key in fieldIdByName) {
      setErrors((current) => ({ ...current, [key]: undefined }));
    }
  };

  const updateStatus = (status: TradeStatus) => {
    setValues((current) => {
      if (status === "open") {
        return { ...current, status, exitDate: "", exitPrice: "" };
      }

      const defaultExitDate =
        current.tradeDate > initialTradeDate
          ? current.tradeDate
          : initialTradeDate;
      return {
        ...current,
        status,
        exitDate: current.exitDate || defaultExitDate,
      };
    });
    setErrors((current) => ({
      ...current,
      exitDate: undefined,
      exitPrice: undefined,
    }));
    setSubmitErrorCode(undefined);
  };

  const focusFirstError = (nextErrors: FormErrors) => {
    const field = (
      ["tradeDate", "ticker", "entryPrice", "quantity", "exitDate", "exitPrice"] as const
    ).find((candidate) => nextErrors[candidate]);
    if (field) document.getElementById(fieldIdByName[field])?.focus();
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    setSubmitErrorCode(undefined);
    const nextErrors: FormErrors = {};
    const ticker = normalizeTradeTicker(values.ticker);

    if (!values.tradeDate) nextErrors.tradeDate = "tradeJournal.validation.tradeDateRequired";
    if (!ticker) nextErrors.ticker = "tradeJournal.validation.tickerRequired";
    if (!values.entryPrice.trim()) {
      nextErrors.entryPrice = "tradeJournal.validation.entryPriceRequired";
    }
    if (!values.quantity.trim()) {
      nextErrors.quantity = "tradeJournal.validation.quantityRequired";
    }
    if (values.status === "closed") {
      if (!values.exitDate) {
        nextErrors.exitDate = "tradeJournal.validation.exitDateRequired";
      }
      if (!values.exitPrice.trim()) {
        nextErrors.exitPrice = "tradeJournal.validation.exitPriceRequired";
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstError(nextErrors);
      return;
    }

    try {
      const normalized = normalizeTradeJournalInput({
        tradeDate: values.tradeDate,
        ticker,
        direction: values.direction,
        entryPrice: Number(values.entryPrice),
        quantity: Number(values.quantity),
        exitDate: values.status === "closed" ? values.exitDate : null,
        exitPrice: values.status === "closed" ? Number(values.exitPrice) : null,
        playbookId: values.playbookId || null,
        thesis: values.thesis,
        entryReason: values.entryReason,
        exitReason: values.exitReason,
        whatWentWell: values.whatWentWell,
        whatWentWrong: values.whatWentWrong,
        lesson: values.lesson,
      });

      const result = await onSubmit(normalized);
      if (!result.success) setSubmitErrorCode(result.errorCode);
    } catch (error) {
      if (error instanceof TradeJournalValidationError) {
        const validationErrors = validationErrorToFields(error.code);
        if (Object.keys(validationErrors).length > 0) {
          setErrors(validationErrors);
          focusFirstError(validationErrors);
          return;
        }
      }

      setSubmitErrorCode(mode === "create" ? "CREATE_FAILED" : "UPDATE_FAILED");
    }
  };

  const heading =
    mode === "create"
      ? t("tradeJournal.form.addTitle")
      : t("tradeJournal.form.editTitle", { ticker: initialEntry?.ticker ?? "" });

  const fieldError = (field: ErrorField) =>
    errors[field] ? (
      <p
        id={`${fieldIdByName[field]}-error`}
        className="mt-1.5 text-xs text-amber-700"
      >
        {t(errors[field])}
      </p>
    ) : null;

  return (
    <section
      id="trade-journal-form"
      aria-labelledby="trade-journal-form-heading"
      className="scroll-mt-5 rounded-2xl border border-teal-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-7"
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2
            id="trade-journal-form-heading"
            className="text-lg font-semibold tracking-[-0.02em] text-slate-950"
          >
            {heading}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {t(
              mode === "create"
                ? "tradeJournal.form.createDescription"
                : "tradeJournal.form.editDescription",
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          aria-label={t("tradeJournal.form.closeAria")}
          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <X aria-hidden="true" className="size-5" strokeWidth={1.8} />
        </button>
      </div>

      <form className="mt-6" onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
        <fieldset disabled={isSubmitting} className="contents">
          <legend className="sr-only">{t("tradeJournal.form.legend")}</legend>

          <fieldset>
            <legend className="text-sm font-semibold text-slate-950">
              {t("tradeJournal.form.tradeSection")}
            </legend>
            <div className="mt-4 grid gap-x-5 gap-y-5 sm:grid-cols-2 xl:grid-cols-5">
              <div>
                <label htmlFor="trade-journal-trade-date" className="text-sm font-medium text-slate-800">
                  {t("tradeJournal.field.tradeDate")} <span aria-hidden="true" className="text-teal-700">*</span>
                </label>
                <input
                  id="trade-journal-trade-date"
                  name="tradeDate"
                  type="date"
                  required
                  value={values.tradeDate}
                  onChange={(event) => updateValue("tradeDate", event.target.value)}
                  aria-invalid={Boolean(errors.tradeDate)}
                  aria-describedby={errors.tradeDate ? "trade-journal-trade-date-error" : undefined}
                  className={`${inputClassName} ${invalidClassName(Boolean(errors.tradeDate))}`}
                />
                {fieldError("tradeDate")}
              </div>

              <div>
                <label htmlFor="trade-journal-ticker" className="text-sm font-medium text-slate-800">
                  {t("tradeJournal.field.ticker")} <span aria-hidden="true" className="text-teal-700">*</span>
                </label>
                <input
                  id="trade-journal-ticker"
                  name="ticker"
                  type="text"
                  required
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={values.ticker}
                  onChange={(event) => updateValue("ticker", normalizeTradeTicker(event.target.value))}
                  aria-invalid={Boolean(errors.ticker)}
                  aria-describedby={errors.ticker ? "trade-journal-ticker-error" : undefined}
                  placeholder={t("tradeJournal.form.tickerPlaceholder")}
                  className={`${inputClassName} font-semibold tracking-[0.04em] ${invalidClassName(Boolean(errors.ticker))}`}
                />
                {fieldError("ticker")}
              </div>

              <div>
                <label htmlFor="trade-journal-direction" className="text-sm font-medium text-slate-800">
                  {t("tradeJournal.field.direction")}
                </label>
                <select
                  id="trade-journal-direction"
                  name="direction"
                  value={values.direction}
                  onChange={(event) => updateValue("direction", event.target.value as TradeDirection)}
                  className={inputClassName}
                >
                  <option value="long">{t("tradeJournal.direction.long")}</option>
                  <option value="short">{t("tradeJournal.direction.short")}</option>
                </select>
              </div>

              <div>
                <label htmlFor="trade-journal-quantity" className="text-sm font-medium text-slate-800">
                  {t("tradeJournal.field.quantity")} <span aria-hidden="true" className="text-teal-700">*</span>
                </label>
                <input
                  id="trade-journal-quantity"
                  name="quantity"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  required
                  value={values.quantity}
                  onChange={(event) => updateValue("quantity", event.target.value)}
                  aria-invalid={Boolean(errors.quantity)}
                  aria-describedby={errors.quantity ? "trade-journal-quantity-error" : undefined}
                  placeholder="0"
                  className={`${inputClassName} ${invalidClassName(Boolean(errors.quantity))}`}
                />
                {fieldError("quantity")}
              </div>

              <div>
                <label htmlFor="trade-journal-entry-price" className="text-sm font-medium text-slate-800">
                  {t("tradeJournal.field.entryPrice")} <span aria-hidden="true" className="text-teal-700">*</span>
                </label>
                <input
                  id="trade-journal-entry-price"
                  name="entryPrice"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  required
                  value={values.entryPrice}
                  onChange={(event) => updateValue("entryPrice", event.target.value)}
                  aria-invalid={Boolean(errors.entryPrice)}
                  aria-describedby={errors.entryPrice ? "trade-journal-entry-price-error" : undefined}
                  placeholder="0.00"
                  className={`${inputClassName} ${invalidClassName(Boolean(errors.entryPrice))}`}
                />
                {fieldError("entryPrice")}
              </div>
            </div>

            <div className="mt-5 max-w-xl">
              <label
                htmlFor="trade-journal-playbook"
                className="text-sm font-medium text-slate-800"
              >
                {t("tradeJournal.field.playbook")}
              </label>
              <select
                id="trade-journal-playbook"
                name="playbookId"
                value={values.playbookId}
                onChange={(event) => updateValue("playbookId", event.target.value)}
                className={inputClassName}
              >
                <option value="">{t("tradeJournal.playbook.none")}</option>
                {playbookOptions.map((option) => {
                  const context = [
                    option.category,
                    t(`playbook.direction.${option.direction}`),
                    option.status === "archived"
                      ? t("tradeJournal.playbook.archived")
                      : option.status === "historical"
                        ? t("tradeJournal.playbook.historical")
                        : null,
                  ].filter(Boolean).join(" · ");

                  return (
                    <option key={option.id} value={option.id}>
                      {option.name} · {context}
                    </option>
                  );
                })}
              </select>
              {playbooksUnavailable ? (
                <p className="mt-1.5 text-xs leading-5 text-amber-700">
                  {t("tradeJournal.playbook.unavailable")}
                </p>
              ) : playbookOptions.length === 0 ? (
                <p className="mt-1.5 text-xs leading-5 text-slate-500">
                  {t("tradeJournal.playbook.noActive")} {" "}
                  <Link
                    href="/playbook"
                    className="font-medium text-teal-700 hover:text-teal-800"
                  >
                    {t("tradeJournal.playbook.manage")}
                  </Link>
                </p>
              ) : (
                <p className="mt-1.5 text-xs leading-5 text-slate-400">
                  {t("tradeJournal.playbook.help")}
                </p>
              )}
            </div>
          </fieldset>

          <fieldset className="mt-6 border-t border-slate-100 pt-6">
            <legend className="text-sm font-semibold text-slate-950">
              {t("tradeJournal.form.positionSection")}
            </legend>
            <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(260px,.8fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <div>
                <span className="text-sm font-medium text-slate-800">
                  {t("tradeJournal.field.status")}
                </span>
                <div className="mt-2 grid grid-cols-2 overflow-hidden rounded-lg border border-slate-200">
                  {(["open", "closed"] as const).map((status) => (
                    <label key={status} className="group cursor-pointer border-r border-slate-200 last:border-r-0">
                      <input
                        className="peer sr-only"
                        type="radio"
                        name="status"
                        value={status}
                        checked={values.status === status}
                        onChange={() => updateStatus(status)}
                      />
                      <span className="flex h-[42px] items-center justify-center text-sm text-slate-600 transition-colors group-hover:bg-slate-50 peer-checked:bg-teal-50 peer-checked:font-semibold peer-checked:text-teal-800 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[-2px] peer-focus-visible:outline-teal-600">
                        {t(`tradeJournal.status.${status}`)}
                      </span>
                    </label>
                  ))}
                </div>
                <p className="mt-1.5 text-xs leading-5 text-slate-400">
                  {t("tradeJournal.form.statusHelp")}
                </p>
              </div>

              {values.status === "closed" ? (
                <>
                  <div>
                    <label htmlFor="trade-journal-exit-date" className="text-sm font-medium text-slate-800">
                      {t("tradeJournal.field.exitDate")} <span aria-hidden="true" className="text-teal-700">*</span>
                    </label>
                    <input
                      id="trade-journal-exit-date"
                      name="exitDate"
                      type="date"
                      min={values.tradeDate || undefined}
                      required
                      value={values.exitDate}
                      onChange={(event) => updateValue("exitDate", event.target.value)}
                      aria-invalid={Boolean(errors.exitDate)}
                      aria-describedby={errors.exitDate ? "trade-journal-exit-date-error" : undefined}
                      className={`${inputClassName} ${invalidClassName(Boolean(errors.exitDate))}`}
                    />
                    {fieldError("exitDate")}
                  </div>

                  <div>
                    <label htmlFor="trade-journal-exit-price" className="text-sm font-medium text-slate-800">
                      {t("tradeJournal.field.exitPrice")} <span aria-hidden="true" className="text-teal-700">*</span>
                    </label>
                    <input
                      id="trade-journal-exit-price"
                      name="exitPrice"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      required
                      value={values.exitPrice}
                      onChange={(event) => updateValue("exitPrice", event.target.value)}
                      aria-invalid={Boolean(errors.exitPrice)}
                      aria-describedby={errors.exitPrice ? "trade-journal-exit-price-error" : undefined}
                      placeholder="0.00"
                      className={`${inputClassName} ${invalidClassName(Boolean(errors.exitPrice))}`}
                    />
                    {fieldError("exitPrice")}
                  </div>
                </>
              ) : (
                <p className="self-center text-sm leading-6 text-slate-500 lg:col-span-2">
                  {t("tradeJournal.form.openHelp")}
                </p>
              )}
            </div>
          </fieldset>

          <div className="mt-6 grid gap-6 border-t border-slate-100 pt-6 xl:grid-cols-2">
            <fieldset>
              <legend className="text-sm font-semibold text-slate-950">
                {t("tradeJournal.form.contextSection")}
              </legend>
              <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                <label className="text-sm font-medium text-slate-800">
                  {t("tradeJournal.field.thesis")} <span className="font-normal text-slate-400">{t("common.optional")}</span>
                  <textarea
                    name="thesis"
                    rows={3}
                    value={values.thesis}
                    onChange={(event) => updateValue("thesis", event.target.value)}
                    placeholder={t("tradeJournal.form.thesisPlaceholder")}
                    className={narrativeClassName}
                  />
                </label>
                <label className="text-sm font-medium text-slate-800">
                  {t("tradeJournal.field.entryReason")} <span className="font-normal text-slate-400">{t("common.optional")}</span>
                  <textarea
                    name="entryReason"
                    rows={3}
                    value={values.entryReason}
                    onChange={(event) => updateValue("entryReason", event.target.value)}
                    placeholder={t("tradeJournal.form.entryReasonPlaceholder")}
                    className={narrativeClassName}
                  />
                </label>
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-semibold text-slate-950">
                {t("tradeJournal.form.reviewSection")}
              </legend>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                {([
                  ["exitReason", "tradeJournal.field.exitReason", "tradeJournal.form.exitReasonPlaceholder"],
                  ["whatWentWell", "tradeJournal.field.whatWentWell", "tradeJournal.form.whatWentWellPlaceholder"],
                  ["whatWentWrong", "tradeJournal.field.whatWentWrong", "tradeJournal.form.whatWentWrongPlaceholder"],
                  ["lesson", "tradeJournal.field.lesson", "tradeJournal.form.lessonPlaceholder"],
                ] as const).map(([field, labelKey, placeholderKey]) => (
                  <label key={field} className="text-sm font-medium text-slate-800">
                    {t(labelKey)} <span className="font-normal text-slate-400">{t("common.optional")}</span>
                    <textarea
                      name={field}
                      rows={3}
                      value={values[field]}
                      onChange={(event) => updateValue(field, event.target.value)}
                      placeholder={t(placeholderKey)}
                      className={narrativeClassName}
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </fieldset>

        {submitErrorCode ? (
          <p
            role="alert"
            className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            {t(ERROR_TRANSLATION_KEYS[submitErrorCode])}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t("common.cancel")}
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={1.8} />
            ) : mode === "create" ? (
              <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
            ) : (
              <Save aria-hidden="true" className="size-4" strokeWidth={1.8} />
            )}
            {isSubmitting
              ? t("common.saving")
              : mode === "create"
                ? t("tradeJournal.addTrade")
                : t("tradeJournal.form.saveChanges")}
          </button>
        </div>
      </form>
    </section>
  );
}

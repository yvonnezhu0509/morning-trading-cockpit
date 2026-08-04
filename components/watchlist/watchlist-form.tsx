"use client";

import { useState } from "react";
import { LoaderCircle, Plus, Save, X } from "lucide-react";
import {
  isValidTicker,
  normalizeTicker,
  WATCHLIST_PRIORITY_OPTIONS,
} from "@/lib/watchlist";
import {
  WATCHLIST_SECTORS,
  type WatchlistItem,
  type WatchlistItemInput,
  type WatchlistPriority,
  type WatchlistSector,
} from "@/types/watchlist";

export type WatchlistFormResult =
  | { success: true }
  | { success: false; formError: string };

type WatchlistFormProps = {
  mode: "create" | "edit";
  initialItem?: WatchlistItem;
  isSubmitting: boolean;
  onSubmit: (input: WatchlistItemInput) => Promise<WatchlistFormResult>;
  onCancel: () => void;
};

type FormValues = {
  ticker: string;
  companyName: string;
  sector: WatchlistSector;
  theme: string;
  priority: WatchlistPriority;
  active: boolean;
  notes: string;
  sortOrder: string;
};

type FormErrors = Partial<Record<"ticker" | "sortOrder", string>>;

const inputClassName =
  "mt-2 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:cursor-not-allowed disabled:bg-slate-50";

function getInitialValues(item?: WatchlistItem): FormValues {
  return item
    ? {
        ticker: item.ticker,
        companyName: item.companyName,
        sector: item.sector,
        theme: item.theme,
        priority: item.priority,
        active: item.active,
        notes: item.notes,
        sortOrder: String(item.sortOrder),
      }
    : {
        ticker: "",
        companyName: "",
        sector: "Semiconductors",
        theme: "",
        priority: "B",
        active: true,
        notes: "",
        sortOrder: "0",
      };
}

export function WatchlistForm({
  mode,
  initialItem,
  isSubmitting,
  onSubmit,
  onCancel,
}: WatchlistFormProps) {
  const [values, setValues] = useState<FormValues>(() => getInitialValues(initialItem));
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string>();

  const updateValue = <Key extends keyof FormValues>(key: Key, value: FormValues[Key]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setSubmitError(undefined);
    if (key === "ticker" || key === "sortOrder") {
      setErrors((current) => ({ ...current, [key]: undefined }));
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setSubmitError(undefined);
    const ticker = normalizeTicker(values.ticker);
    const sortOrder = values.sortOrder.trim() ? Number(values.sortOrder) : 0;
    const nextErrors: FormErrors = {};

    if (!ticker) {
      nextErrors.ticker = "请输入 ticker。";
    } else if (!isValidTicker(ticker)) {
      nextErrors.ticker = "ticker 只能包含字母、数字、点或连字符。";
    }

    if (!Number.isInteger(sortOrder)) {
      nextErrors.sortOrder = "排序值必须是整数。";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      document
        .getElementById(nextErrors.ticker ? "watchlist-ticker" : "watchlist-sort-order")
        ?.focus();
      return;
    }

    const result = await onSubmit({
      ticker,
      companyName: values.companyName.trim(),
      sector: values.sector,
      theme: values.theme.trim(),
      priority: values.priority,
      active: values.active,
      notes: values.notes.trim(),
      sortOrder,
    });

    if (!result.success) {
      setSubmitError(result.formError);
    }
  };

  const heading = mode === "create" ? "添加股票" : `编辑 ${initialItem?.ticker ?? "股票"}`;

  return (
    <section
      id="watchlist-form"
      aria-labelledby="watchlist-form-heading"
      className="rounded-2xl border border-teal-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-7"
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 id="watchlist-form-heading" className="text-lg font-semibold tracking-[-0.02em] text-slate-950">
            {heading}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {mode === "create" ? "加入每天的新闻与盘前扫描范围。" : "更新股票信息和扫描优先级。"}
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSubmitting}
          aria-label="关闭股票表单"
          className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <X aria-hidden="true" className="size-5" strokeWidth={1.8} />
        </button>
      </div>

      <form className="mt-6" onSubmit={handleSubmit} noValidate aria-busy={isSubmitting}>
        <fieldset disabled={isSubmitting} className="contents">
          <legend className="sr-only">股票信息</legend>
          <div className="grid gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
            <div>
              <label htmlFor="watchlist-ticker" className="text-sm font-medium text-slate-800">
                Ticker <span aria-hidden="true" className="text-teal-700">*</span>
              </label>
              <input
                id="watchlist-ticker"
                name="ticker"
                type="text"
                required
                autoCapitalize="characters"
                spellCheck={false}
                value={values.ticker}
                onChange={(event) => updateValue("ticker", normalizeTicker(event.target.value))}
                aria-invalid={Boolean(errors.ticker)}
                aria-describedby={errors.ticker ? "watchlist-ticker-error" : undefined}
                placeholder="例如：NVDA、BRK.B"
                className={`${inputClassName} font-semibold tracking-[0.04em] ${errors.ticker ? "border-amber-500 focus:border-amber-500 focus:ring-amber-100" : ""}`}
              />
              {errors.ticker ? (
                <p id="watchlist-ticker-error" className="mt-1.5 text-xs text-amber-700">
                  {errors.ticker}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="watchlist-company-name" className="text-sm font-medium text-slate-800">
                公司名称 <span className="font-normal text-slate-400">（建议填写）</span>
              </label>
              <input
                id="watchlist-company-name"
                name="companyName"
                type="text"
                value={values.companyName}
                onChange={(event) => updateValue("companyName", event.target.value)}
                placeholder="例如：NVIDIA"
                className={inputClassName}
              />
            </div>

            <div>
              <label htmlFor="watchlist-sector" className="text-sm font-medium text-slate-800">
                板块
              </label>
              <select
                id="watchlist-sector"
                name="sector"
                value={values.sector}
                onChange={(event) => updateValue("sector", event.target.value as WatchlistSector)}
                className={inputClassName}
              >
                {WATCHLIST_SECTORS.map((sector) => (
                  <option key={sector} value={sector}>{sector}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="watchlist-theme" className="text-sm font-medium text-slate-800">
                主题 <span className="font-normal text-slate-400">（可选）</span>
              </label>
              <input
                id="watchlist-theme"
                name="theme"
                type="text"
                value={values.theme}
                onChange={(event) => updateValue("theme", event.target.value)}
                placeholder="AI Compute、HBM、Cloud"
                className={inputClassName}
              />
            </div>

            <div>
              <label htmlFor="watchlist-priority" className="text-sm font-medium text-slate-800">
                优先级
              </label>
              <select
                id="watchlist-priority"
                name="priority"
                value={values.priority}
                onChange={(event) => updateValue("priority", event.target.value as WatchlistPriority)}
                className={inputClassName}
              >
                {WATCHLIST_PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="watchlist-sort-order" className="text-sm font-medium text-slate-800">
                排序值 <span className="font-normal text-slate-400">（可选）</span>
              </label>
              <input
                id="watchlist-sort-order"
                name="sortOrder"
                type="number"
                step="1"
                value={values.sortOrder}
                onChange={(event) => updateValue("sortOrder", event.target.value)}
                aria-invalid={Boolean(errors.sortOrder)}
                aria-describedby={errors.sortOrder ? "watchlist-sort-order-error" : undefined}
                className={`${inputClassName} ${errors.sortOrder ? "border-amber-500 focus:border-amber-500 focus:ring-amber-100" : ""}`}
              />
              {errors.sortOrder ? (
                <p id="watchlist-sort-order-error" className="mt-1.5 text-xs text-amber-700">
                  {errors.sortOrder}
                </p>
              ) : null}
            </div>

            <div className="md:col-span-2 xl:col-span-3">
              <label htmlFor="watchlist-notes" className="text-sm font-medium text-slate-800">
                备注 <span className="font-normal text-slate-400">（可选）</span>
              </label>
              <textarea
                id="watchlist-notes"
                name="notes"
                rows={3}
                value={values.notes}
                onChange={(event) => updateValue("notes", event.target.value)}
                placeholder="记录关注原因、关键事件或盘前需要检查的条件。"
                className={`${inputClassName} resize-y`}
              />
            </div>

            <label className="flex w-fit cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700">
              <input
                type="checkbox"
                name="active"
                checked={values.active}
                onChange={(event) => updateValue("active", event.target.checked)}
                className="size-4 rounded border-slate-300 accent-teal-700"
              />
              当前启用
            </label>
          </div>
        </fieldset>

        {submitError ? (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900"
          >
            {submitError}
          </div>
        ) : null}

        <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            取消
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
            {isSubmitting ? "保存中…" : mode === "create" ? "添加股票" : "保存修改"}
          </button>
        </div>
      </form>
    </section>
  );
}

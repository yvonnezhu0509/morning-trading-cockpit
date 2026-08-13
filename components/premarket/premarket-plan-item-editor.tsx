"use client";

import { useEffect, useRef, useState } from "react";
import { LoaderCircle, Save, X } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { ERROR_TRANSLATION_KEYS, type AppErrorCode } from "@/lib/app-errors";
import { linesToValues, valuesToLines } from "@/lib/premarket-plan";
import {
  PREMARKET_CLASSIFICATIONS,
  PREMARKET_DIRECTIONS,
  type PremarketPlanItem,
  type PremarketPlanItemInput,
} from "@/types/premarket-plan";

type SaveResult = { success: true } | { success: false; errorCode: AppErrorCode };
type Props = {
  item: PremarketPlanItem;
  initialValues?: PremarketPlanItemInput;
  aiApplied?: boolean;
  frozen: boolean;
  onClose: () => void;
  onSave: (input: PremarketPlanItemInput) => Promise<SaveResult>;
};

export function PremarketPlanItemEditor({ item, initialValues = item, aiApplied = false, frozen, onClose, onSave }: Props) {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLElement>(null);
  const firstEditableControlRef = useRef<HTMLSelectElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  const [classification, setClassification] = useState(initialValues.classification);
  const [direction, setDirection] = useState(initialValues.direction);
  const [importance, setImportance] = useState(String(initialValues.importanceScore));
  const [catalystSummary, setCatalystSummary] = useState(initialValues.catalystSummary);
  const [whatChanged, setWhatChanged] = useState(initialValues.whatChanged);
  const [bullCase, setBullCase] = useState(initialValues.bullCase);
  const [bearCase, setBearCase] = useState(initialValues.bearCase);
  const [triggers, setTriggers] = useState(() => valuesToLines(initialValues.triggerConditions));
  const [invalidations, setInvalidations] = useState(() => valuesToLines(initialValues.invalidationConditions));
  const [doNotTrade, setDoNotTrade] = useState(() => valuesToLines(initialValues.doNotTradeConditions));
  const [isSaving, setIsSaving] = useState(false);
  const [errorCode, setErrorCode] = useState<AppErrorCode>();
  const [isSaved, setIsSaved] = useState(false);

  const controlClass = "mt-2 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:bg-slate-50 disabled:text-slate-500";

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;

    (frozen ? closeButtonRef.current : firstEditableControlRef.current)?.focus({ preventScroll: true });

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;

      const focusableElements = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hidden && element.getAttribute("aria-hidden") !== "true");

      if (focusableElements.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement;
      const focusIsOutside = !(activeElement instanceof Node) || !dialog.contains(activeElement);

      if (event.shiftKey && (activeElement === first || focusIsOutside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (activeElement === last || focusIsOutside)) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocused?.isConnected) previouslyFocused.focus({ preventScroll: true });
    };
  }, [frozen]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const score = Number(importance);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      setErrorCode("UPDATE_FAILED");
      return;
    }
    setIsSaving(true);
    setErrorCode(undefined);
    setIsSaved(false);
    const result = await onSave({
      classification,
      direction,
      importanceScore: Math.round(score),
      catalystSummary,
      whatChanged,
      bullCase,
      bearCase,
      triggerConditions: linesToValues(triggers),
      invalidationConditions: linesToValues(invalidations),
      doNotTradeConditions: linesToValues(doNotTrade),
    });
    if (result.success) {
      setIsSaved(true);
    } else {
      setErrorCode(result.errorCode);
    }
    setIsSaving(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/30 p-0 sm:items-center sm:p-5" role="presentation">
      <section ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="premarket-editor-title" className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">{item.ticker}</p>
            <h2 id="premarket-editor-title" className="mt-1 text-lg font-semibold text-slate-950">{t("premarket.editor.title", { ticker: item.ticker })}</h2>
          </div>
          <button ref={closeButtonRef} type="button" onClick={onClose} aria-label={t("premarket.editor.closeAria")} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"><X className="size-5" aria-hidden="true" /></button>
        </header>
        <form onSubmit={handleSubmit} className="space-y-6 p-5 sm:p-6">
          {frozen ? <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{t("premarket.editor.frozenNotice")}</p> : null}
          {aiApplied ? <p role="status" className="rounded-lg bg-teal-50 px-3 py-2 text-sm font-medium text-teal-800">{t("premarket.ai.appliedToForm")}</p> : null}
          <fieldset disabled={frozen || isSaving} className="space-y-6 disabled:opacity-80">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="text-sm font-medium text-slate-700">{t("premarket.table.classification")}
                <select ref={firstEditableControlRef} value={classification} onChange={(event) => setClassification(event.target.value as typeof classification)} className={controlClass}>
                  {PREMARKET_CLASSIFICATIONS.map((value) => <option key={value} value={value}>{t(`premarket.classification.${value}`)}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">{t("premarket.table.direction")}
                <select value={direction} onChange={(event) => setDirection(event.target.value as typeof direction)} className={controlClass}>
                  {PREMARKET_DIRECTIONS.map((value) => <option key={value} value={value}>{t(`premarket.direction.${value}`)}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">{t("premarket.table.importance")}
                <input type="number" min={0} max={100} step={1} value={importance} onChange={(event) => setImportance(event.target.value)} className={controlClass} />
                <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">{t("premarket.editor.importanceHelp")}</span>
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextArea label={t("premarket.editor.catalyst")} value={catalystSummary} onChange={setCatalystSummary} className={controlClass} />
              <TextArea label={t("premarket.editor.whatChanged")} value={whatChanged} onChange={setWhatChanged} className={controlClass} />
              <TextArea label={t("premarket.editor.bullCase")} value={bullCase} onChange={setBullCase} className={controlClass} />
              <TextArea label={t("premarket.editor.bearCase")} value={bearCase} onChange={setBearCase} className={controlClass} />
            </div>
            <div className="grid gap-4 lg:grid-cols-3">
              <ConditionArea label={t("premarket.editor.triggerConditions")} value={triggers} onChange={setTriggers} help={t("premarket.editor.linesHelp")} className={controlClass} />
              <ConditionArea label={t("premarket.editor.invalidationConditions")} value={invalidations} onChange={setInvalidations} help={t("premarket.editor.linesHelp")} className={controlClass} />
              <ConditionArea label={t("premarket.editor.doNotTradeConditions")} value={doNotTrade} onChange={setDoNotTrade} help={t("premarket.editor.linesHelp")} className={controlClass} />
            </div>
          </fieldset>
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-sm">
            <div><dt className="text-slate-500">{t("premarket.editor.aiConfidence")}</dt><dd className="mt-1 font-medium text-slate-800">{item.aiConfidence ?? t("premarket.editor.notAvailable")}</dd></div>
            <div><dt className="text-slate-500">{t("premarket.editor.sourceCount")}</dt><dd className="mt-1 font-medium text-slate-800">{item.sourceCount}</dd></div>
          </dl>
          {errorCode ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{t(ERROR_TRANSLATION_KEYS[errorCode])}</p> : null}
          <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">{t("common.cancel")}</button>
            {!frozen ? <button type="submit" disabled={isSaving} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">{isSaving ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}{t(isSaving ? "common.saving" : "premarket.editor.save")}</button> : null}
          </div>
          {isSaved ? <p role="status" className="rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-800">{t("premarket.notice.itemSaved", { ticker: item.ticker })}</p> : null}
        </form>
      </section>
    </div>
  );
}

function TextArea({ label, value, onChange, className }: { label: string; value: string; onChange: (value: string) => void; className: string }) {
  return <label className="text-sm font-medium text-slate-700">{label}<textarea value={value} onChange={(event) => onChange(event.target.value)} className={`${className} min-h-28 resize-y`} /></label>;
}

function ConditionArea({ label, value, onChange, help, className }: { label: string; value: string; onChange: (value: string) => void; help: string; className: string }) {
  return <label className="text-sm font-medium text-slate-700">{label}<textarea value={value} onChange={(event) => onChange(event.target.value)} className={`${className} min-h-32 resize-y`} /><span className="mt-1 block text-xs font-normal text-slate-500">{help}</span></label>;
}

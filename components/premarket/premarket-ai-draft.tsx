"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, LoaderCircle, RefreshCw, Sparkles } from "lucide-react";
import { PremarketAiOverview } from "@/components/premarket/premarket-ai-overview";
import { PremarketAiStockCard } from "@/components/premarket/premarket-ai-stock-card";
import { useTranslation } from "@/hooks/use-translation";
import { ERROR_TRANSLATION_KEYS, type AppErrorCode } from "@/lib/app-errors";
import { PremarketAiClientError, requestPremarketAiDraft } from "@/lib/premarket-ai/client";
import type {
  PremarketAiDraft as PremarketAiDraftValue,
  PremarketAiDraftResponse,
  PremarketAiLocale,
} from "@/types/premarket-ai";

type Stock = PremarketAiDraftValue["focus_stocks"][number];
type Props = {
  planDate: string;
  locale: PremarketAiLocale;
  frozen: boolean;
  onApplyOverview: (draft: PremarketAiDraftValue) => boolean;
  onApplyStock: (stock: Stock) => boolean;
};

export function PremarketAiDraft({ planDate, locale, frozen, onApplyOverview, onApplyStock }: Props) {
  const { t } = useTranslation();
  const [result, setResult] = useState<PremarketAiDraftResponse>();
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorCode, setErrorCode] = useState<AppErrorCode>();
  const [failedForce, setFailedForce] = useState(false);
  const controllerRef = useRef<AbortController | undefined>(undefined);
  const requestIdRef = useRef(0);
  const busyRef = useRef(false);

  useEffect(() => () => {
    requestIdRef.current += 1;
    controllerRef.current?.abort();
  }, []);

  async function generate(force: boolean, skipConfirmation = false) {
    if (busyRef.current) return;
    if (force && !skipConfirmation && !window.confirm(t("premarket.ai.regenerateConfirm"))) return;

    busyRef.current = true;
    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsGenerating(true);
    setErrorCode(undefined);
    setFailedForce(force);

    try {
      const response = await requestPremarketAiDraft({ planDate, locale, force, signal: controller.signal });
      if (requestId !== requestIdRef.current) return;
      setResult(response);
    } catch (error) {
      if (requestId !== requestIdRef.current || (error instanceof Error && error.name === "AbortError")) return;
      setErrorCode(error instanceof PremarketAiClientError ? error.code : "PREMARKET_AI_FAILED");
    } finally {
      if (requestId === requestIdRef.current) {
        busyRef.current = false;
        setIsGenerating(false);
        controllerRef.current = undefined;
      }
    }
  }

  const hasDraft = Boolean(result);

  return (
    <section aria-labelledby="premarket-ai-draft-title" aria-busy={isGenerating} className="rounded-2xl border border-teal-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-teal-700"><Sparkles className="size-5" aria-hidden="true" /><p className="text-xs font-semibold uppercase tracking-[0.14em]">{t("premarket.ai.eyebrow")}</p></div>
          <h2 id="premarket-ai-draft-title" className="mt-2 text-lg font-semibold text-slate-950">{t("premarket.ai.title")}</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">{t("premarket.ai.description")}</p>
        </div>
        <button
          type="button"
          onClick={() => void generate(hasDraft)}
          disabled={isGenerating}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isGenerating ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : hasDraft ? <RefreshCw className="size-4" aria-hidden="true" /> : <Sparkles className="size-4" aria-hidden="true" />}
          {t(isGenerating ? "premarket.ai.generating" : hasDraft ? "premarket.ai.regenerate" : "premarket.ai.generate")}
        </button>
      </div>

      {frozen ? <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">{t("premarket.ai.frozenApplyHelp")}</p> : null}

      {errorCode ? (
        <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <div className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><p>{t(ERROR_TRANSLATION_KEYS[errorCode])}</p></div>
          <button type="button" onClick={() => void generate(failedForce, true)} disabled={isGenerating} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 font-medium text-rose-800 hover:bg-rose-100 disabled:opacity-60"><RefreshCw className="size-4" aria-hidden="true" />{t("common.retry")}</button>
        </div>
      ) : null}

      {result ? (
        <div key={result.metadata.inputHash} className="mt-6 space-y-6 border-t border-slate-200 pt-6">
          <PremarketAiOverview draft={result.draft} metadata={result.metadata} frozen={frozen} onApply={() => onApplyOverview(result.draft)} />
          <section>
            <div>
              <h3 className="text-base font-semibold text-slate-950">{t("premarket.ai.focusStocks")}</h3>
              <p className="mt-1 text-sm text-slate-500">{t("premarket.ai.focusStocksDescription")}</p>
            </div>
            {result.draft.focus_stocks.length ? (
              <div className="mt-4 grid gap-4 xl:grid-cols-2">
                {result.draft.focus_stocks.map((stock) => <PremarketAiStockCard key={stock.ticker} stock={stock} frozen={frozen} onApply={onApplyStock} />)}
              </div>
            ) : <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-600">{t("premarket.ai.noFocusStocks")}</p>}
          </section>
        </div>
      ) : !errorCode && !isGenerating ? <p className="mt-5 rounded-xl bg-slate-50 px-4 py-4 text-sm leading-6 text-slate-600">{t("premarket.ai.idleHelp")}</p> : null}

      <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-500">{t("premarket.ai.disclaimer")}</p>
    </section>
  );
}

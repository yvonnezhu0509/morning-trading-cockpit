"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardPenLine } from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import { useTranslation } from "@/hooks/use-translation";
import type { PremarketAiDraft } from "@/types/premarket-ai";

type Stock = PremarketAiDraft["focus_stocks"][number];
type Props = { stock: Stock; frozen: boolean; onApply: (stock: Stock) => boolean };

export function PremarketAiStockCard({ stock, frozen, onApply }: Props) {
  const { t } = useTranslation();
  const [applied, setApplied] = useState(false);

  function applyStock() {
    if (frozen) return;
    setApplied(onApply(stock));
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="text-lg font-semibold text-slate-950">
            <StockTickerLink ticker={stock.ticker} className="font-semibold" />
          </h4>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge>{t(`premarket.ai.stockClassification.${stock.classification}`)}</Badge>
            <Badge>{t(`premarket.direction.${stock.directional_bias}`)}</Badge>
            <Badge>{t("premarket.ai.priorityValue", { score: stock.priority_score })}</Badge>
            <Badge>{t("premarket.ai.confidenceValue", { score: stock.confidence_score })}</Badge>
          </div>
        </div>
        <div className="text-right">
          <button type="button" onClick={applyStock} disabled={frozen} title={frozen ? t("premarket.ai.frozenApplyHelp") : undefined} className="inline-flex items-center gap-2 rounded-lg border border-teal-200 px-3 py-2 text-sm font-medium text-teal-800 hover:bg-teal-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400">
            <ClipboardPenLine className="size-4" aria-hidden="true" />{t("premarket.ai.applyToPlan")}
          </button>
          {applied ? <p role="status" className="mt-2 flex items-center justify-end gap-1 text-xs font-medium text-teal-700"><CheckCircle2 className="size-3.5" aria-hidden="true" />{t("premarket.ai.appliedToForm")}</p> : null}
        </div>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label={t("premarket.ai.catalyst")} value={stock.catalyst} />
        <Field label={t("premarket.ai.whatChanged")} value={stock.what_changed} />
        <Field label={t("premarket.ai.bullishCase")} value={stock.bullish_case} />
        <Field label={t("premarket.ai.bearishCase")} value={stock.bearish_case} />
        <Field label={t("premarket.ai.confirmationTrigger")} value={stock.confirmation_trigger} />
        <Field label={t("premarket.ai.invalidation")} value={stock.invalidation} />
        <Field label={t("premarket.ai.doNotTradeCondition")} value={stock.do_not_trade_condition} />
        <Field label={t("premarket.ai.evidenceSummary")} value={stock.evidence_summary} />
      </div>
      <div className="mt-4">
        <p className="text-xs font-medium text-slate-500">{t("premarket.ai.sourceTypes")}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">{stock.source_types.map((source) => <Badge key={source}>{t(`premarket.ai.source.${source}`)}</Badge>)}</div>
      </div>
    </article>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1.5 text-sm leading-6 text-slate-700">{value}</p></div>;
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{children}</span>;
}

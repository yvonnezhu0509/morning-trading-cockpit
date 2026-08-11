"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardPenLine } from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import { useTranslation } from "@/hooks/use-translation";
import type { PremarketAiDraft, PremarketAiDraftMetadata } from "@/types/premarket-ai";

type Props = {
  draft: PremarketAiDraft;
  metadata: PremarketAiDraftMetadata;
  frozen: boolean;
  onApply: () => boolean;
};

export function PremarketAiOverview({ draft, metadata, frozen, onApply }: Props) {
  const { t } = useTranslation();
  const [applied, setApplied] = useState(false);

  function applyOverview() {
    if (frozen) return;
    setApplied(onApply());
  }

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">{t("premarket.ai.overview")}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-teal-100 px-2.5 py-1 text-xs font-semibold text-teal-800">
                {t(`premarket.ai.regime.${draft.market_regime.label}`)}
              </span>
              <span className="text-xs text-slate-500">
                {t("premarket.ai.confidenceValue", { score: draft.market_regime.confidence_score })}
              </span>
            </div>
          </div>
          <div className="text-right">
            <button
              type="button"
              onClick={applyOverview}
              disabled={frozen}
              title={frozen ? t("premarket.ai.frozenApplyHelp") : undefined}
              className="inline-flex items-center gap-2 rounded-lg border border-teal-200 bg-white px-3 py-2 text-sm font-medium text-teal-800 hover:bg-teal-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
            >
              <ClipboardPenLine className="size-4" aria-hidden="true" />
              {t("premarket.ai.applyOverview")}
            </button>
            {applied ? <p role="status" className="mt-2 flex items-center justify-end gap-1 text-xs font-medium text-teal-700"><CheckCircle2 className="size-3.5" aria-hidden="true" />{t("premarket.ai.appliedToForm")}</p> : null}
          </div>
        </div>
        <p className="mt-4 text-sm leading-6 text-slate-700">{draft.market_regime.rationale}</p>
      </div>

      <TextSection title={t("premarket.ai.executiveSummary")} text={draft.executive_summary} />

      <div className="grid gap-4 lg:grid-cols-2">
        <CollectionSection title={t("premarket.ai.focusThemes")} emptyText={t("premarket.ai.noneIdentified")}>
          {draft.focus_themes.map((theme, index) => (
            <article key={`${theme.theme}-${index}`} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h4 className="font-medium text-slate-900">{theme.theme}</h4>
                <span className="text-xs font-semibold tabular-nums text-teal-700">{theme.importance_score} / 100</span>
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-600">{theme.why_it_matters}</p>
              <TickerList values={theme.related_tickers} />
            </article>
          ))}
        </CollectionSection>
        <CollectionSection title={t("premarket.ai.marketRisks")} emptyText={t("premarket.ai.noneIdentified")}>
          {draft.market_risks.map((risk, index) => (
            <article key={`${risk.risk}-${index}`} className="rounded-xl border border-slate-200 p-4">
              <h4 className="font-medium text-slate-900">{risk.risk}</h4>
              <p className="mt-2 text-sm leading-6 text-slate-600">{risk.evidence}</p>
              <TickerList values={risk.affected_tickers} />
            </article>
          ))}
        </CollectionSection>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <StringList title={t("premarket.ai.unresolvedQuestions")} values={draft.unresolved_questions} />
        <StringList title={t("premarket.ai.crossChecks")} values={draft.cross_checks} />
      </div>

      <details className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
        <summary className="cursor-pointer font-medium text-slate-600">{t("premarket.ai.metadata")}</summary>
        <dl className="mt-3 grid gap-x-5 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
          <Meta label={t("premarket.ai.model")} value={metadata.model} />
          <Meta label={t("premarket.ai.promptVersion")} value={metadata.promptVersion} />
          <Meta label={t("premarket.ai.inputHash")} value={metadata.inputHash.slice(0, 12)} />
          <Meta label={t("premarket.ai.analysisLanguage")} value={t(`premarket.ai.locale.${metadata.locale}`)} />
          <Meta label={t("premarket.ai.newsUsed")} value={String(metadata.newsItemsUsed)} />
          <Meta label={t("premarket.ai.researchUsed")} value={String(metadata.researchItemsUsed)} />
          <Meta label={t("premarket.ai.watchlistConsidered")} value={String(metadata.watchlistItemsConsidered)} />
          <Meta label={t("premarket.ai.tokenUsage")} value={`${metadata.inputTokens.toLocaleString(metadata.locale)} / ${metadata.outputTokens.toLocaleString(metadata.locale)}`} />
        </dl>
      </details>
    </div>
  );
}

function TextSection({ title, text }: { title: string; text: string }) {
  return <section><h3 className="text-sm font-semibold text-slate-900">{title}</h3><p className="mt-2 text-base leading-7 text-slate-700">{text}</p></section>;
}

function CollectionSection({ title, emptyText, children }: { title: string; emptyText: string; children: React.ReactNode }) {
  const hasChildren = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return <section><h3 className="text-sm font-semibold text-slate-900">{title}</h3><div className="mt-3 space-y-3">{hasChildren ? children : <p className="text-sm text-slate-500">{emptyText}</p>}</div></section>;
}

function StringList({ title, values }: { title: string; values: string[] }) {
  const { t } = useTranslation();
  return <section className="rounded-xl border border-slate-200 p-4"><h3 className="text-sm font-semibold text-slate-900">{title}</h3>{values.length ? <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">{values.map((value, index) => <li key={`${value}-${index}`} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-teal-600" aria-hidden="true" /><span>{value}</span></li>)}</ul> : <p className="mt-3 text-sm text-slate-500">{t("premarket.ai.noneIdentified")}</p>}</section>;
}

function TickerList({ values }: { values: string[] }) {
  if (!values.length) return null;
  return <div className="mt-3 flex flex-wrap gap-1.5">{values.map((ticker) => <StockTickerLink key={ticker} ticker={ticker} className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700" />)}</div>;
}

function Meta({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0"><dt>{label}</dt><dd className="mt-0.5 break-words font-medium text-slate-700">{value}</dd></div>;
}

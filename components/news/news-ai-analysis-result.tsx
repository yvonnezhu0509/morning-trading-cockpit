"use client";

import { AlertTriangle, Sparkles } from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import { useTranslation } from "@/hooks/use-translation";
import {
  formatAffectedTickersEmpty,
  formatAiNewsDirection,
  formatAiNewsEventType,
  formatAiNewsNovelty,
  formatAiNewsScore,
  formatAiNewsTimeHorizon,
  formatAiNewsVolatility,
  formatAnalysisCacheStatus,
  formatAnalysisLocale,
} from "@/lib/ai-news-analysis/ui-formatters";
import type { NewsAiAnalysisView } from "@/lib/ai-news-analysis/client";

function AnalysisList({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;

  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
      <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h5>
      <ul className="mt-2 list-disc space-y-1.5 pl-4 text-sm leading-6 text-slate-700">
        {items.map((item, index) => (
          <li key={`${index}-${item}`} className="[overflow-wrap:anywhere]">{item}</li>
        ))}
      </ul>
    </section>
  );
}

export function NewsAiAnalysisResult({
  analysis,
  cached,
}: {
  analysis: NewsAiAnalysisView;
  cached: boolean;
}) {
  const { dictionary, t } = useTranslation();
  const metadata = [
    { label: t("news.ai.direction"), value: formatAiNewsDirection(analysis.direction, dictionary) },
    { label: t("news.ai.importance"), value: formatAiNewsScore(analysis.importance_score) },
    { label: t("news.ai.confidence"), value: formatAiNewsScore(analysis.confidence_score) },
    { label: t("news.ai.eventType"), value: formatAiNewsEventType(analysis.event_type, dictionary) },
    { label: t("news.ai.timeHorizon"), value: formatAiNewsTimeHorizon(analysis.time_horizon, dictionary) },
    { label: t("news.ai.novelty"), value: formatAiNewsNovelty(analysis.novelty, dictionary) },
    { label: t("news.ai.expectedVolatility"), value: formatAiNewsVolatility(analysis.expected_volatility, dictionary) },
  ];

  return (
    <section
      aria-label={t("news.ai.title")}
      className="mt-3 min-w-0 rounded-xl border border-teal-100 bg-teal-50/40 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-800">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <h4 className="font-semibold text-slate-950">{t("news.ai.title")}</h4>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-white px-2.5 py-1 font-medium text-teal-800 ring-1 ring-inset ring-teal-200">
            {formatAnalysisCacheStatus(cached, dictionary)}
          </span>
          <span className="text-slate-500">
            {t("news.ai.analysisLanguage", {
              language: formatAnalysisLocale(analysis.analysisLocale),
            })}
          </span>
        </div>
      </div>

      <div className="mt-4 min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">{t("news.ai.summary")}</p>
        <p className="mt-1.5 text-[15px] font-medium leading-7 text-slate-900 [overflow-wrap:anywhere]">
          {analysis.summary}
        </p>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
          <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("news.ai.whatChanged")}</h5>
          <p className="mt-2 text-sm leading-6 text-slate-700 [overflow-wrap:anywhere]">{analysis.what_changed}</p>
        </section>
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
          <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("news.ai.tradingRelevance")}</h5>
          <p className="mt-2 text-sm leading-6 text-slate-700 [overflow-wrap:anywhere]">{analysis.trading_relevance}</p>
        </section>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {metadata.map(({ label, value }) => (
          <div key={label} className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="mt-1 text-sm font-medium text-slate-800 [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-4 min-w-0">
        <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("news.ai.affectedTickers")}</h5>
        {analysis.affected_tickers.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {analysis.affected_tickers.map((ticker) => (
              <StockTickerLink key={ticker} ticker={ticker} className="rounded-md bg-teal-100 px-2 py-1 text-xs font-semibold text-teal-900" />
            ))}
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-600">{formatAffectedTickersEmpty(dictionary)}</p>
        )}
      </section>

      {analysis.facts.length > 0 || analysis.inferences.length > 0 || analysis.risks.length > 0 ? (
        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          <AnalysisList title={t("news.ai.facts")} items={analysis.facts} />
          <AnalysisList title={t("news.ai.inferences")} items={analysis.inferences} />
          <AnalysisList title={t("news.ai.risks")} items={analysis.risks} />
        </div>
      ) : null}

      {analysis.needs_review ? (
        <p className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
          {t("news.ai.manualReview")}
        </p>
      ) : null}

      <p className="mt-4 text-xs leading-5 text-slate-500">{t("news.ai.disclaimer")}</p>
    </section>
  );
}

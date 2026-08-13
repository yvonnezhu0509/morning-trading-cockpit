"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import { TodaySectionHeader } from "@/components/today/today-section-header";
import { useTranslation } from "@/hooks/use-translation";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import type {
  TodayPlanData,
  TodaySectionState,
} from "@/hooks/use-today-dashboard-data";
import type {
  PremarketClassification,
  PremarketDirection,
} from "@/types/premarket-plan";

export function TodayPlanSummary({
  state,
  onRetry,
}: {
  state: TodaySectionState<TodayPlanData>;
  onRetry: () => void;
}) {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="today-plan-heading" className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <TodaySectionHeader
        id="today-plan-heading"
        title={t("today.plan.title")}
        href="/premarket-plan"
        actionLabel={t("today.plan.viewFull")}
      />

      {state.status === "loading" ? (
        <PlanSkeleton />
      ) : state.status === "error" ? (
        <SectionError
          message={t(ERROR_TRANSLATION_KEYS[state.errorCode])}
          onRetry={onRetry}
        />
      ) : !state.data.plan ? (
        <PlanEmpty
          title={t("today.plan.noPlanTitle")}
          description={t("today.plan.noPlanDescription")}
          action={t("today.plan.openPlan")}
        />
      ) : (
        <PlanContent data={state.data} />
      )}
    </section>
  );
}

function PlanContent({ data }: { data: TodayPlanData }) {
  const { t } = useTranslation();
  const plan = data.plan;
  if (!plan) return null;

  const stats = [
    {
      label: t("today.plan.status"),
      value: t(`premarket.status.${plan.status}`),
    },
    { label: t("today.plan.totalStocks"), value: String(data.counts.total) },
    { label: t("today.plan.actionable"), value: String(data.counts.actionable) },
    { label: t("today.plan.eventRisk"), value: String(data.counts.eventRisk) },
  ];

  return (
    <div className="p-5 sm:p-6">
      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl bg-slate-50 px-3 py-3">
            <dt className="text-[11px] font-medium text-slate-500">{stat.label}</dt>
            <dd className="mt-1 text-base font-semibold tabular-nums text-slate-950">{stat.value}</dd>
          </div>
        ))}
      </dl>

      {plan.marketRegime.trim() ? (
        <p className="mt-4 text-sm leading-6 text-slate-600">
          <span className="font-semibold text-slate-800">{t("today.plan.marketRegime")}:</span>{" "}
          {plan.marketRegime}
        </p>
      ) : null}

      {data.focusRows.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-7 text-center">
          <h3 className="text-sm font-semibold text-slate-900">{t("today.plan.noFocusTitle")}</h3>
          <p className="mx-auto mt-1.5 max-w-lg text-sm leading-6 text-slate-500">
            {t("today.plan.noFocusDescription")}
          </p>
        </div>
      ) : (
        <div className="mt-5 divide-y divide-slate-100 border-y border-slate-100">
          {data.focusRows.map((row) => (
            <article key={row.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h3 className="mr-1 text-base font-semibold">
                  <StockTickerLink ticker={row.ticker} className="font-semibold" />
                </h3>
                <ClassificationBadge value={row.classification} />
                <DirectionBadge value={row.direction} />
                <span className="ml-auto whitespace-nowrap text-xs font-semibold tabular-nums text-slate-500">
                  {t("today.plan.importance", { score: row.importanceScore })}
                </span>
              </div>
              <dl className="mt-3 grid min-w-0 gap-3 text-sm sm:grid-cols-2">
                <Condition
                  label={t("today.plan.trigger")}
                  value={row.firstTrigger ?? t("common.noValue")}
                />
                <Condition
                  label={t("today.plan.invalidation")}
                  value={row.firstInvalidation ?? t("common.noValue")}
                />
              </dl>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function ClassificationBadge({ value }: { value: PremarketClassification }) {
  const { t } = useTranslation();
  const className = value === "actionable"
    ? "bg-teal-50 text-teal-800"
    : value === "event_risk"
      ? "bg-amber-50 text-amber-800"
      : "bg-slate-100 text-slate-600";
  return (
    <span className={`rounded-md px-2 py-1 text-[11px] font-semibold ${className}`}>
      {t(`premarket.classification.${value}`)}
    </span>
  );
}

function DirectionBadge({ value }: { value: PremarketDirection }) {
  const { t } = useTranslation();
  const className = value === "bullish"
    ? "bg-sky-50 text-sky-700"
    : value === "bearish"
      ? "bg-rose-50 text-rose-700"
      : value === "mixed"
        ? "bg-amber-50 text-amber-800"
        : "bg-slate-100 text-slate-600";
  return (
    <span className={`rounded-md px-2 py-1 text-[11px] font-medium ${className}`}>
      {t(`premarket.direction.${value}`)}
    </span>
  );
}

function Condition({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-slate-50 px-3 py-2.5">
      <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">{label}</dt>
      <dd className="mt-1 break-words leading-5 text-slate-700">{value}</dd>
    </div>
  );
}

function PlanEmpty({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action: string;
}) {
  return (
    <div className="px-5 py-10 text-center sm:px-6">
      <h3 className="text-base font-semibold text-slate-950">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{description}</p>
      <Link href="/premarket-plan" className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800">
        {action}
      </Link>
    </div>
  );
}

function PlanSkeleton() {
  return (
    <div className="p-5 sm:p-6">
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" aria-hidden="true">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-[58px] animate-pulse rounded-xl bg-slate-100" />
        ))}
      </div>
      <div className="mt-5 space-y-3" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-xl bg-slate-100" />
        ))}
      </div>
    </div>
  );
}

function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="px-5 py-10 text-center sm:px-6">
      <p className="text-sm text-rose-700">{message}</p>
      <button type="button" onClick={onRetry} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-teal-800 hover:bg-teal-50">
        <RefreshCw aria-hidden="true" className="size-4" />
        {t("common.retry")}
      </button>
    </div>
  );
}

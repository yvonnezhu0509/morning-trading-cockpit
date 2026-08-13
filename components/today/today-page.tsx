"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { CalendarDays, ClipboardPenLine, ListChecks } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { TodayAiNewsSummary } from "@/components/today/today-ai-news-summary";
import { TodayMarketSnapshot } from "@/components/today/today-market-snapshot";
import { TodayPlanSummary } from "@/components/today/today-plan-summary";
import { TodayRecentNews } from "@/components/today/today-recent-news";
import { useTodayDashboardData } from "@/hooks/use-today-dashboard-data";
import { useTranslation } from "@/hooks/use-translation";
import { PACIFIC_TIME_ZONE } from "@/lib/pacific-date";

export function TodayPage({ pacificDate }: { pacificDate: string }) {
  const { locale } = useTranslation();
  const dashboard = useTodayDashboardData({ todayDate: pacificDate, locale });
  return <TodayDashboardView pacificDate={pacificDate} dashboard={dashboard} />;
}

export function TodayDashboardView({
  pacificDate,
  dashboard,
  marketSnapshot,
}: {
  pacificDate: string;
  dashboard: ReturnType<typeof useTodayDashboardData>;
  marketSnapshot?: ReactNode;
}) {
  const { locale, t } = useTranslation();
  const formattedDate = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        dateStyle: "full",
        timeZone: PACIFIC_TIME_ZONE,
      }).format(new Date(`${pacificDate}T12:00:00.000Z`)),
    [locale, pacificDate],
  );

  const headerAction = (
    <div className="flex max-w-full flex-wrap items-center gap-2.5 sm:gap-3">
      <span className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-slate-500">
        <CalendarDays aria-hidden="true" className="size-4 text-slate-400" strokeWidth={1.8} />
        {t("today.pacificDate", { date: formattedDate })}
      </span>
      <Link
        href="/research-inbox"
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50"
      >
        <ClipboardPenLine aria-hidden="true" className="size-4" strokeWidth={1.8} />
        {t("today.addObservation")}
      </Link>
      <Link
        href="/premarket-plan"
        className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-teal-700 px-3.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
      >
        <ListChecks aria-hidden="true" className="size-4" strokeWidth={1.8} />
        {t("today.openPlan")}
      </Link>
    </div>
  );

  return (
    <>
      <PageHeader
        title={t("today.title")}
        description={t("today.description")}
        action={headerAction}
      />

      <main
        data-today-pacific-date={pacificDate}
        className="min-w-0 space-y-5 p-5 sm:p-8 lg:p-10"
      >
        {marketSnapshot ?? <TodayMarketSnapshot />}

        <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(320px,5fr)]">
          <TodayPlanSummary state={dashboard.plan} onRetry={dashboard.retryPlan} />
          <TodayAiNewsSummary
            state={dashboard.aiInsights}
            onRetry={dashboard.retryAiInsights}
          />
        </div>

        <TodayRecentNews
          state={dashboard.recentNews}
          onRetry={dashboard.retryRecentNews}
        />
      </main>
    </>
  );
}

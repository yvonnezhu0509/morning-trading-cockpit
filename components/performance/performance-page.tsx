"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { DirectionComparison } from "@/components/performance/direction-comparison";
import { PerformanceEmptyState } from "@/components/performance/performance-empty-state";
import { PerformanceFilters } from "@/components/performance/performance-filters";
import { PerformanceSummary } from "@/components/performance/performance-summary";
import { PlaybookPerformanceTable } from "@/components/performance/playbook-performance-table";
import { PageHeader } from "@/components/page-header";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import {
  aggregatePerformance,
  applyPerformanceFilters,
  EMPTY_PERFORMANCE_FILTERS,
  getPerformancePlaybookOptions,
  getPerformancePopulationState,
  groupPerformanceByDirection,
  groupPerformanceByPlaybook,
  resolvePlaybookPerformance,
} from "@/lib/performance-analytics";
import {
  listPerformanceAnalyticsData,
  PerformanceAnalyticsError,
} from "@/lib/performance-analytics-supabase";
import { listPlaybooks } from "@/lib/playbook-supabase";
import type {
  PerformanceAnalyticsDataset,
  PerformanceFilters as FilterState,
  PerformanceTrade,
} from "@/types/performance-analytics";
import type { Playbook } from "@/types/playbook";

const EMPTY_CLOSED_TRADES: readonly PerformanceTrade[] = [];

export function PerformancePage() {
  const { t } = useTranslation();
  const [dataset, setDataset] = useState<PerformanceAnalyticsDataset>();
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [playbooksUnavailable, setPlaybooksUnavailable] = useState(false);
  const [filters, setFilters] = useState<FilterState>(() => ({ ...EMPTY_PERFORMANCE_FILTERS }));
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<TranslationKey>();
  const loadingRef = useRef(false);
  const initialLoadStartedRef = useRef(false);

  const loadData = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setIsLoading(true);
    setLoadError(undefined);

    const [datasetResult, playbooksResult] = await Promise.allSettled([
      listPerformanceAnalyticsData(),
      listPlaybooks(),
    ]);

    if (datasetResult.status === "fulfilled") {
      setDataset(datasetResult.value);
    } else {
      setLoadError(
        datasetResult.reason instanceof PerformanceAnalyticsError
          ? ERROR_TRANSLATION_KEYS[datasetResult.reason.code]
          : "error.LOAD_FAILED",
      );
    }

    if (playbooksResult.status === "fulfilled") {
      setPlaybooks(playbooksResult.value);
      setPlaybooksUnavailable(false);
    } else {
      setPlaybooks([]);
      setPlaybooksUnavailable(true);
    }

    loadingRef.current = false;
    setIsLoading(false);
  }, []);

  useEffect(() => {
    if (initialLoadStartedRef.current) return;
    initialLoadStartedRef.current = true;
    void loadData();
  }, [loadData]);

  const closedTrades = dataset?.closedTrades ?? EMPTY_CLOSED_TRADES;
  const filteredTrades = useMemo(
    () => applyPerformanceFilters(closedTrades, filters),
    [closedTrades, filters],
  );
  const playbookOptions = useMemo(
    () => getPerformancePlaybookOptions(closedTrades, playbooks),
    [closedTrades, playbooks],
  );
  const summary = useMemo(() => aggregatePerformance(filteredTrades), [filteredTrades]);
  const directions = useMemo(
    () => groupPerformanceByDirection(filteredTrades),
    [filteredTrades],
  );
  const playbookGroups = useMemo(
    () =>
      resolvePlaybookPerformance(
        groupPerformanceByPlaybook(filteredTrades),
        playbooks,
      ),
    [filteredTrades, playbooks],
  );
  const clearFilters = () => setFilters({ ...EMPTY_PERFORMANCE_FILTERS });
  const populationState = getPerformancePopulationState(
    dataset?.totalJournalTrades ?? 0,
    closedTrades.length,
    filteredTrades.length,
  );

  return (
    <>
      <PageHeader
        title={t("performance.title")}
        description={t("performance.description")}
      />

      <main className="min-w-0 space-y-6 p-5 sm:p-8 lg:p-10">
        {isLoading ? (
          <section
            aria-live="polite"
            aria-busy="true"
            className="flex min-h-72 items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center"
          >
            <div>
              <LoaderCircle aria-hidden="true" className="mx-auto size-7 animate-spin text-teal-700" strokeWidth={1.8} />
              <p className="mt-3 text-sm font-medium text-slate-700">{t("performance.loading")}</p>
            </div>
          </section>
        ) : loadError ? (
          <section role="alert" className="rounded-2xl border border-amber-200 bg-white px-6 py-10 text-center">
            <h2 className="text-base font-semibold text-slate-950">{t("performance.loadFailedTitle")}</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">{t(loadError)}</p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
            >
              <RefreshCw aria-hidden="true" className="size-4" strokeWidth={1.8} />
              {t("common.retry")}
            </button>
          </section>
        ) : populationState === "no-trades" ? (
          <PerformanceEmptyState kind="no-trades" />
        ) : populationState === "no-closed" ? (
          <PerformanceEmptyState kind="no-closed" />
        ) : (
          <>
            <PerformanceFilters
              filters={filters}
              playbookOptions={playbookOptions}
              playbooksUnavailable={playbooksUnavailable}
              onChange={setFilters}
              onClear={clearFilters}
            />

            {populationState === "no-filtered" ? (
              <PerformanceEmptyState kind="no-filtered" onClearFilters={clearFilters} />
            ) : (
              <>
                <PerformanceSummary metrics={summary} />
                <DirectionComparison rows={directions} />
                <PlaybookPerformanceTable groups={playbookGroups} />
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}

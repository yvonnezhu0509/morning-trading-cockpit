"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle, Lock, Plus, RefreshCw, Unlock } from "lucide-react";
import { MarketContextPanel } from "@/components/market-context/market-context-panel";
import { PageHeader } from "@/components/page-header";
import { PremarketAiDraft } from "@/components/premarket/premarket-ai-draft";
import { PremarketEmptyState } from "@/components/premarket/premarket-empty-state";
import { PremarketPlanItemEditor } from "@/components/premarket/premarket-plan-item-editor";
import { PremarketPlanOverview, type PremarketSaveResult } from "@/components/premarket/premarket-plan-overview";
import { PremarketPlanTable } from "@/components/premarket/premarket-plan-table";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey, TranslationValues } from "@/i18n/get-dictionary";
import { ERROR_TRANSLATION_KEYS, type AppErrorCode } from "@/lib/app-errors";
import { sortPremarketItems } from "@/lib/premarket-plan";
import {
  hasPremarketOverviewContent,
  hasPremarketStockContent,
  mapPremarketAiOverviewToInput,
  mapPremarketAiStockToInput,
} from "@/lib/premarket-ai/ui-mapping";
import {
  ensurePremarketPlanFromWatchlist,
  getPremarketPlan,
  PremarketPlanError,
  setPremarketPlanStatus,
  syncPremarketPlanWithWatchlist,
  updatePremarketPlanItem,
  updatePremarketPlanSummary,
} from "@/lib/premarket-plan-supabase";
import type { PremarketPlan, PremarketPlanItem, PremarketPlanItemInput, PremarketPlanOverviewInput } from "@/types/premarket-plan";
import type { PremarketAiDraft as PremarketAiDraftValue } from "@/types/premarket-ai";

type Message = { key: TranslationKey; values?: TranslationValues };
type Props = { initialPlanDate: string };

function errorCode(error: unknown, fallback: AppErrorCode): AppErrorCode {
  return error instanceof PremarketPlanError ? error.code : fallback;
}

export function PremarketPlanPage({ initialPlanDate }: Props) {
  const { locale, t } = useTranslation();
  const [selectedDate, setSelectedDate] = useState(initialPlanDate);
  const [plan, setPlan] = useState<PremarketPlan | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<AppErrorCode>();
  const [notice, setNotice] = useState<Message>();
  const [actionError, setActionError] = useState<AppErrorCode>();
  const [isCreating, setIsCreating] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [editingItem, setEditingItem] = useState<PremarketPlanItem>();
  const [overviewApplication, setOverviewApplication] = useState<{ revision: number; input: PremarketPlanOverviewInput }>();
  const [stockApplication, setStockApplication] = useState<{ revision: number; ticker: string; input: PremarketPlanItemInput }>();
  const overviewDraftRef = useRef<PremarketPlanOverviewInput | undefined>(undefined);
  const applicationRevisionRef = useRef(0);
  const requestIdRef = useRef(0);

  const retrievePlan = useCallback(async (planDate: string, requestId: number) => {
    try {
      const nextPlan = await getPremarketPlan(planDate);
      if (requestId === requestIdRef.current) {
        setPlan(nextPlan);
        overviewDraftRef.current = nextPlan ? planOverviewInput(nextPlan) : undefined;
        setOverviewApplication(undefined);
        setStockApplication(undefined);
        setEditingItem(undefined);
      }
    } catch (error) {
      if (requestId === requestIdRef.current) {
        setPlan(null);
        setLoadError(errorCode(error, "LOAD_FAILED"));
      }
    } finally {
      if (requestId === requestIdRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    void retrievePlan(selectedDate, requestId);
  }, [retrievePlan, selectedDate]);

  function selectDate(value: string) {
    if (!value) return;
    setIsLoading(true);
    setLoadError(undefined);
    setActionError(undefined);
    setNotice(undefined);
    setPlan(null);
    setEditingItem(undefined);
    setOverviewApplication(undefined);
    setStockApplication(undefined);
    overviewDraftRef.current = undefined;
    setSelectedDate(value);
  }

  function retryLoad() {
    setIsLoading(true);
    setLoadError(undefined);
    const requestId = ++requestIdRef.current;
    void retrievePlan(selectedDate, requestId);
  }

  const classificationCounts = useMemo(() => ({
    actionable: plan?.items.filter((item) => item.classification === "actionable").length ?? 0,
    watch: plan?.items.filter((item) => item.classification === "watch").length ?? 0,
    eventRisk: plan?.items.filter((item) => item.classification === "event_risk").length ?? 0,
    ignore: plan?.items.filter((item) => item.classification === "ignore").length ?? 0,
  }), [plan]);

  async function createPlan() {
    if (isCreating) return;
    setIsCreating(true);
    setActionError(undefined);
    setNotice(undefined);
    try {
      const nextPlan = await ensurePremarketPlanFromWatchlist(selectedDate);
      setPlan(nextPlan);
      overviewDraftRef.current = planOverviewInput(nextPlan);
      setNotice({ key: nextPlan.items.length ? "premarket.notice.created" : "premarket.notice.createdEmpty" });
    } catch (error) {
      setActionError(errorCode(error, "CREATE_FAILED"));
    } finally {
      setIsCreating(false);
    }
  }

  async function syncPlan() {
    if (isSyncing || !plan || plan.status === "frozen") return;
    setIsSyncing(true);
    setActionError(undefined);
    setNotice(undefined);
    try {
      const result = await syncPremarketPlanWithWatchlist(plan.planDate);
      setPlan(result.plan);
      setNotice(result.addedCount ? { key: "premarket.notice.synced", values: { count: result.addedCount } } : { key: "premarket.notice.syncCurrent" });
    } catch (error) {
      setActionError(errorCode(error, "UPDATE_FAILED"));
    } finally {
      setIsSyncing(false);
    }
  }

  async function saveOverview(input: PremarketPlanOverviewInput): Promise<PremarketSaveResult> {
    if (!plan) return { success: false, errorCode: "PLAN_NOT_FOUND" };
    setActionError(undefined);
    try {
      const updated = await updatePremarketPlanSummary(plan.id, input);
      setPlan((current) => current ? { ...updated, items: current.items } : current);
      overviewDraftRef.current = input;
      return { success: true };
    } catch (error) {
      return { success: false, errorCode: errorCode(error, "UPDATE_FAILED") };
    }
  }

  function applyAiOverview(draft: PremarketAiDraftValue): boolean {
    if (!plan || plan.status === "frozen") return false;
    const current = overviewDraftRef.current ?? planOverviewInput(plan);
    if (hasPremarketOverviewContent(current) && !window.confirm(t("premarket.ai.overviewOverwriteConfirm"))) return false;
    const input = mapPremarketAiOverviewToInput(draft);
    overviewDraftRef.current = input;
    setOverviewApplication({ revision: ++applicationRevisionRef.current, input });
    return true;
  }

  function applyAiStock(stock: PremarketAiDraftValue["focus_stocks"][number]): boolean {
    if (!plan || plan.status === "frozen") return false;
    const item = plan.items.find((candidate) => candidate.ticker === stock.ticker);
    if (!item) return false;
    if (hasPremarketStockContent(item) && !window.confirm(t("premarket.ai.stockOverwriteConfirm"))) return false;
    const input = mapPremarketAiStockToInput(stock);
    setStockApplication({ revision: ++applicationRevisionRef.current, ticker: item.ticker, input });
    setEditingItem(item);
    return true;
  }

  function openItem(item: PremarketPlanItem) {
    setStockApplication(undefined);
    setEditingItem(item);
  }

  async function saveItem(input: PremarketPlanItemInput): Promise<PremarketSaveResult> {
    if (!editingItem) return { success: false, errorCode: "PLAN_NOT_FOUND" };
    try {
      const updated = await updatePremarketPlanItem(editingItem.id, input);
      setPlan((current) => current ? { ...current, items: sortPremarketItems(current.items.map((item) => item.id === updated.id ? updated : item)) } : current);
      setEditingItem(updated);
      return { success: true };
    } catch (error) {
      return { success: false, errorCode: errorCode(error, "UPDATE_FAILED") };
    }
  }

  async function changeStatus() {
    if (!plan || isChangingStatus) return;
    const freeze = plan.status !== "frozen";
    if (!window.confirm(t(freeze ? "premarket.freezeConfirm" : "premarket.unfreezeConfirm"))) return;
    setIsChangingStatus(true);
    setActionError(undefined);
    try {
      const updated = await setPremarketPlanStatus(plan.id, freeze ? "frozen" : "draft");
      setPlan((current) => current ? { ...updated, items: current.items } : current);
      setNotice({ key: freeze ? "premarket.notice.frozen" : "premarket.notice.unfrozen" });
    } catch (error) {
      setActionError(errorCode(error, "UPDATE_FAILED"));
    } finally {
      setIsChangingStatus(false);
    }
  }

  const headerAction = (
    <div className="flex max-w-full flex-wrap items-end gap-2 sm:gap-3">
      <label className="min-w-0 text-xs font-medium text-slate-600">
        <span className="mb-1 block">{t("premarket.date")}</span>
        <input type="date" value={selectedDate} onChange={(event) => selectDate(event.target.value)} className="max-w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" />
      </label>
      {!isLoading && !loadError ? plan ? plan.status !== "frozen" ? (
        <button type="button" onClick={() => void syncPlan()} disabled={isSyncing} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">{isSyncing ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}{t(isSyncing ? "premarket.syncing" : "premarket.sync")}</button>
      ) : null : (
        <button type="button" onClick={() => void createPlan()} disabled={isCreating} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">{isCreating ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}{t(isCreating ? "premarket.creating" : "premarket.create")}</button>
      ) : null}
    </div>
  );

  return (
    <>
      <PageHeader title={t("premarket.title")} description={t("premarket.description")} action={headerAction} />
      <main className="min-w-0 space-y-5 px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
        {notice ? <p role="status" className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800">{t(notice.key, notice.values)}</p> : null}
        {actionError ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{t(ERROR_TRANSLATION_KEYS[actionError])}</p> : null}
        {isLoading ? <div className="flex min-h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500"><LoaderCircle className="mr-2 size-5 animate-spin text-teal-700" aria-hidden="true" />{t("premarket.loading")}</div> : loadError ? (
          <section className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center"><h2 className="font-semibold text-slate-950">{t("premarket.loadFailedTitle")}</h2><p className="mt-2 text-sm text-slate-600">{t(ERROR_TRANSLATION_KEYS[loadError])}</p><button type="button" onClick={retryLoad} className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-teal-700 hover:bg-teal-50"><RefreshCw className="size-4" aria-hidden="true" />{t("common.retry")}</button></section>
        ) : !plan ? <PremarketEmptyState onCreate={() => void createPlan()} isCreating={isCreating} /> : (
          <div className="space-y-5">
            {plan.status === "frozen" ? <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">{t("premarket.frozenBanner")}</p> : null}
            <section aria-label={t("premarket.statsAria")} className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
              <Stat label={t("premarket.stats.date")} value={plan.planDate} />
              <Stat label={t("premarket.stats.status")} value={t(`premarket.status.${plan.status}`)} />
              <Stat label={t("premarket.stats.stocks")} value={String(plan.items.length)} />
              <Stat label={t("premarket.stats.actionable")} value={String(classificationCounts.actionable)} />
              <Stat label={t("premarket.stats.watch")} value={String(classificationCounts.watch)} />
              <Stat label={t("premarket.stats.eventRisk")} value={String(classificationCounts.eventRisk)} />
              <Stat label={t("premarket.stats.ignore")} value={String(classificationCounts.ignore)} />
            </section>
            <div className="flex justify-end"><button type="button" onClick={() => void changeStatus()} disabled={isChangingStatus} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60">{isChangingStatus ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : plan.status === "frozen" ? <Unlock className="size-4" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}{t(plan.status === "frozen" ? "premarket.unfreeze" : "premarket.freeze")}</button></div>
            <MarketContextPanel />
            <PremarketPlanOverview
              key={`${plan.id}:${overviewApplication?.revision ?? 0}`}
              plan={plan}
              initialValues={overviewApplication?.input ?? planOverviewInput(plan)}
              aiApplied={Boolean(overviewApplication)}
              onValuesChange={(input) => { overviewDraftRef.current = input; }}
              onSave={saveOverview}
            />
            <PremarketAiDraft
              key={`${plan.id}:${locale}`}
              planDate={plan.planDate}
              locale={locale}
              frozen={plan.status === "frozen"}
              onApplyOverview={applyAiOverview}
              onApplyStock={applyAiStock}
            />
            <PremarketPlanTable items={plan.items} onOpen={openItem} />
          </div>
        )}
      </main>
      {editingItem && plan ? <PremarketPlanItemEditor key={`${editingItem.id}:${stockApplication?.ticker === editingItem.ticker ? stockApplication.revision : 0}`} item={editingItem} initialValues={stockApplication?.ticker === editingItem.ticker ? stockApplication.input : undefined} aiApplied={stockApplication?.ticker === editingItem.ticker} frozen={plan.status === "frozen"} onClose={() => setEditingItem(undefined)} onSave={saveItem} /> : null}
    </>
  );
}

function planOverviewInput(plan: PremarketPlan): PremarketPlanOverviewInput {
  return {
    marketRegime: plan.marketRegime,
    marketSummary: plan.marketSummary,
    focusThemes: plan.focusThemes,
    keyRisks: plan.keyRisks,
  };
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-1 text-xl font-semibold text-slate-950">{value}</p></div>;
}

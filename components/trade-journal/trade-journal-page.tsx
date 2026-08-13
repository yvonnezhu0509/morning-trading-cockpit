"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import {
  TradeEntryForm,
  type TradeEntryFormResult,
} from "@/components/trade-journal/trade-entry-form";
import { TradeJournalEmptyState } from "@/components/trade-journal/trade-journal-empty-state";
import { formatTradePnl } from "@/components/trade-journal/trade-journal-format";
import { TradeJournalList } from "@/components/trade-journal/trade-journal-list";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey, TranslationValues } from "@/i18n/get-dictionary";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import { calculateTradePerformance } from "@/lib/trade-journal";
import { listPlaybooks } from "@/lib/playbook-supabase";
import {
  createTradeJournalEntry,
  deleteTradeJournalEntry,
  listTradeJournalEntries,
  TradeJournalError,
  updateTradeJournalEntry,
} from "@/lib/trade-journal-supabase";
import type {
  CreateTradeJournalEntryInput,
  TradeJournalEntry,
  UpdateTradeJournalEntryInput,
} from "@/types/trade-journal";
import type { Playbook } from "@/types/playbook";

type MessageDescriptor = {
  key: TranslationKey;
  values?: TranslationValues;
};

type FormState =
  | { mode: "create" }
  | { mode: "edit"; entry: TradeJournalEntry };

function getFriendlyError(
  error: unknown,
  fallback: TranslationKey,
): MessageDescriptor {
  return {
    key:
      error instanceof TradeJournalError
        ? ERROR_TRANSLATION_KEYS[error.code]
        : fallback,
  };
}

function sortTradeJournalEntries(entries: TradeJournalEntry[]): TradeJournalEntry[] {
  return entries.toSorted(
    (left, right) =>
      right.tradeDate.localeCompare(left.tradeDate) ||
      right.createdAt.localeCompare(left.createdAt) ||
      right.id.localeCompare(left.id),
  );
}

function removePendingId(current: Set<string>, id: string): Set<string> {
  const next = new Set(current);
  next.delete(id);
  return next;
}

export function TradeJournalPage({ initialTradeDate }: { initialTradeDate: string }) {
  const { locale, t } = useTranslation();
  const [entries, setEntries] = useState<TradeJournalEntry[]>([]);
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [playbooksUnavailable, setPlaybooksUnavailable] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<MessageDescriptor>();
  const [successMessage, setSuccessMessage] = useState<MessageDescriptor>();
  const [actionError, setActionError] = useState<MessageDescriptor>();
  const [formState, setFormState] = useState<FormState>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const loadingRef = useRef(false);
  const initialLoadStartedRef = useRef(false);

  const loadData = useCallback(async () => {
    if (loadingRef.current) return;

    loadingRef.current = true;
    setIsLoading(true);
    setLoadError(undefined);
    setActionError(undefined);

    const [entriesResult, playbooksResult] = await Promise.allSettled([
      listTradeJournalEntries(),
      listPlaybooks(),
    ]);

    if (entriesResult.status === "fulfilled") {
      setEntries(entriesResult.value);
    } else {
      setLoadError(getFriendlyError(entriesResult.reason, "error.LOAD_FAILED"));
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

  const summary = useMemo(() => {
    let openTrades = 0;
    let closedTrades = 0;
    let grossRealizedPnl = 0;
    let wins = 0;

    for (const entry of entries) {
      const performance = calculateTradePerformance(entry);
      if (performance.status === "open") {
        openTrades += 1;
        continue;
      }

      closedTrades += 1;
      grossRealizedPnl += performance.realizedPnl ?? 0;
      if (performance.outcome === "win") wins += 1;
    }

    return {
      openTrades,
      closedTrades,
      grossRealizedPnl,
      winRate: closedTrades > 0 ? (wins / closedTrades) * 100 : null,
    };
  }, [entries]);

  const focusForm = () => {
    window.requestAnimationFrame(() => {
      document.getElementById("trade-journal-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      document.getElementById("trade-journal-ticker")?.focus({ preventScroll: true });
    });
  };

  const openCreateForm = () => {
    setFormState({ mode: "create" });
    setSuccessMessage(undefined);
    setActionError(undefined);
    focusForm();
  };

  const openEditForm = (entry: TradeJournalEntry) => {
    setFormState({ mode: "edit", entry });
    setSuccessMessage(undefined);
    setActionError(undefined);
    focusForm();
  };

  const handleSubmit = async (
    input: CreateTradeJournalEntryInput | UpdateTradeJournalEntryInput,
  ): Promise<TradeEntryFormResult> => {
    if (!formState || isSubmitting) {
      return { success: false, errorCode: "CREATE_FAILED" };
    }

    setIsSubmitting(true);
    setSuccessMessage(undefined);
    setActionError(undefined);

    try {
      if (formState.mode === "create") {
        const created = await createTradeJournalEntry(input);
        setEntries((current) => sortTradeJournalEntries([created, ...current]));
        setSuccessMessage({
          key: "tradeJournal.notice.created",
          values: { ticker: created.ticker },
        });
      } else {
        const updated = await updateTradeJournalEntry(formState.entry.id, input);
        setEntries((current) =>
          sortTradeJournalEntries(
            current.map((entry) => (entry.id === updated.id ? updated : entry)),
          ),
        );
        setSuccessMessage({
          key: "tradeJournal.notice.updated",
          values: { ticker: updated.ticker },
        });
      }

      setFormState(undefined);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        errorCode:
          error instanceof TradeJournalError
            ? error.code
            : formState.mode === "create"
              ? "CREATE_FAILED"
              : "UPDATE_FAILED",
      };
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingIds.has(id)) return;

    const entry = entries.find((current) => current.id === id);
    setDeletingIds((current) => new Set(current).add(id));
    setSuccessMessage(undefined);
    setActionError(undefined);

    try {
      await deleteTradeJournalEntry(id);
      setEntries((current) => current.filter((item) => item.id !== id));
      if (formState?.mode === "edit" && formState.entry.id === id) {
        setFormState(undefined);
      }
      setSuccessMessage({
        key: "tradeJournal.notice.deleted",
        values: { ticker: entry?.ticker ?? "" },
      });
    } catch (error) {
      setActionError(getFriendlyError(error, "error.DELETE_FAILED"));
    } finally {
      setDeletingIds((current) => removePendingId(current, id));
    }
  };

  const metrics = [
    {
      key: "open",
      label: t("tradeJournal.summary.open"),
      value: String(summary.openTrades),
    },
    {
      key: "closed",
      label: t("tradeJournal.summary.closed"),
      value: String(summary.closedTrades),
    },
    {
      key: "pnl",
      label: t("tradeJournal.summary.grossPnl"),
      value: formatTradePnl(summary.grossRealizedPnl, locale),
      valueClassName:
        summary.grossRealizedPnl > 0
          ? "text-emerald-700"
          : summary.grossRealizedPnl < 0
            ? "text-rose-700"
            : "text-slate-950",
    },
    {
      key: "win-rate",
      label: t("tradeJournal.summary.winRate"),
      value:
        summary.winRate === null
          ? t("tradeJournal.summary.unavailable")
          : new Intl.NumberFormat(locale, {
              style: "percent",
              maximumFractionDigits: 1,
            }).format(summary.winRate / 100),
      valueAriaLabel:
        summary.winRate === null
          ? t("tradeJournal.summary.noClosedTrades")
          : undefined,
    },
  ];

  return (
    <>
      <PageHeader
        title={t("tradeJournal.title")}
        description={t("tradeJournal.description")}
        action={
          <button
            type="button"
            onClick={openCreateForm}
            disabled={isLoading || Boolean(loadError)}
            className="inline-flex w-fit items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            {t("tradeJournal.addTrade")}
          </button>
        }
      />

      <div className="min-w-0 space-y-6 p-5 sm:p-8 lg:p-10">
        {successMessage ? (
          <div
            role="status"
            className="rounded-lg border border-teal-200 bg-white px-4 py-3 text-sm text-teal-800"
          >
            {t(successMessage.key, successMessage.values)}
          </div>
        ) : null}

        {isLoading ? (
          <section
            aria-live="polite"
            aria-busy="true"
            className="flex min-h-72 items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center"
          >
            <div>
              <LoaderCircle
                aria-hidden="true"
                className="mx-auto size-7 animate-spin text-teal-700"
                strokeWidth={1.8}
              />
              <p className="mt-3 text-sm font-medium text-slate-700">
                {t("tradeJournal.loading")}
              </p>
            </div>
          </section>
        ) : loadError ? (
          <section
            className="rounded-2xl border border-amber-200 bg-white px-6 py-10 text-center"
            role="alert"
          >
            <h2 className="text-base font-semibold text-slate-950">
              {t("tradeJournal.loadFailedTitle")}
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
              {t(loadError.key, loadError.values)}
            </p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
            >
              <RefreshCw aria-hidden="true" className="size-4" strokeWidth={1.8} />
              {t("common.retry")}
            </button>
          </section>
        ) : (
          <>
            <section
              aria-label={t("tradeJournal.summary.aria")}
              className="grid grid-cols-2 gap-3 xl:grid-cols-4"
            >
              {metrics.map((metric) => (
                <div
                  key={metric.key}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-5"
                >
                  <p className="text-xs font-medium text-slate-500">{metric.label}</p>
                  <p
                    aria-label={metric.valueAriaLabel}
                    className={`mt-2 text-xl font-semibold tracking-[-0.03em] sm:text-2xl ${metric.valueClassName ?? "text-slate-950"}`}
                  >
                    {metric.value}
                  </p>
                </div>
              ))}
            </section>

            {formState ? (
              <TradeEntryForm
                key={formState.mode === "create" ? "create" : formState.entry.id}
                mode={formState.mode}
                initialTradeDate={initialTradeDate}
                initialEntry={formState.mode === "edit" ? formState.entry : undefined}
                playbooks={playbooks}
                playbooksUnavailable={playbooksUnavailable}
                isSubmitting={isSubmitting}
                onSubmit={handleSubmit}
                onCancel={() => setFormState(undefined)}
              />
            ) : null}

            {actionError ? (
              <div
                role="alert"
                className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
              >
                {t(actionError.key, actionError.values)}
              </div>
            ) : null}

            {entries.length === 0 ? (
              <TradeJournalEmptyState onAdd={openCreateForm} />
            ) : (
              <TradeJournalList
                entries={entries}
                playbooks={playbooks}
                deletingIds={deletingIds}
                savingId={
                  isSubmitting && formState?.mode === "edit"
                    ? formState.entry.id
                    : undefined
                }
                onEdit={openEditForm}
                onDelete={handleDelete}
              />
            )}
          </>
        )}
      </div>
    </>
  );
}

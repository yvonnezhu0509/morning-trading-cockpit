"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { PlaybookEmptyState } from "@/components/playbook/playbook-empty-state";
import {
  PlaybookForm,
  type PlaybookFormResult,
} from "@/components/playbook/playbook-form";
import { PlaybookList } from "@/components/playbook/playbook-list";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey, TranslationValues } from "@/i18n/get-dictionary";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import {
  createPlaybook,
  deletePlaybook,
  listPlaybooks,
  PlaybookError,
  updatePlaybook,
} from "@/lib/playbook-supabase";
import type {
  Playbook,
  PlaybookCreateInput,
  PlaybookUpdateInput,
} from "@/types/playbook";

type MessageDescriptor = {
  key: TranslationKey;
  values?: TranslationValues;
};

type FormState =
  | { mode: "create" }
  | { mode: "edit"; playbook: Playbook };

function getFriendlyError(
  error: unknown,
  fallback: TranslationKey,
): MessageDescriptor {
  if (!(error instanceof PlaybookError)) return { key: fallback };

  if (error.code === "DUPLICATE_PLAYBOOK_NAME") {
    return { key: "playbook.error.duplicateName" };
  }
  if (error.code === "INVALID_PLAYBOOK_INPUT") {
    return { key: "playbook.error.invalidInput" };
  }

  return { key: ERROR_TRANSLATION_KEYS[error.code] };
}

function sortPlaybooks(playbooks: Playbook[]): Playbook[] {
  return playbooks.toSorted(
    (left, right) =>
      Number(right.active) - Number(left.active) ||
      right.updatedAt.localeCompare(left.updatedAt) ||
      left.name.localeCompare(right.name) ||
      left.id.localeCompare(right.id),
  );
}

function playbookToInput(
  playbook: Playbook,
  active = playbook.active,
): PlaybookUpdateInput {
  return {
    name: playbook.name,
    category: playbook.category,
    direction: playbook.direction,
    active,
    description: playbook.description,
    marketConditions: playbook.marketConditions,
    entryCriteria: playbook.entryCriteria,
    invalidationConditions: playbook.invalidationConditions,
    managementRules: playbook.managementRules,
    riskRules: playbook.riskRules,
    mistakesToAvoid: playbook.mistakesToAvoid,
  };
}

function removePendingId(current: Set<string>, id: string): Set<string> {
  const next = new Set(current);
  next.delete(id);
  return next;
}

export function PlaybookPage() {
  const { t } = useTranslation();
  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<MessageDescriptor>();
  const [notice, setNotice] = useState<MessageDescriptor>();
  const [actionError, setActionError] = useState<MessageDescriptor>();
  const [formState, setFormState] = useState<FormState>();
  const [isSaving, setIsSaving] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(() => new Set());
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const loadingRef = useRef(false);
  const initialLoadStartedRef = useRef(false);

  const loadData = useCallback(async () => {
    if (loadingRef.current) return;

    loadingRef.current = true;
    setIsLoading(true);
    setLoadError(undefined);
    setActionError(undefined);

    try {
      setPlaybooks(await listPlaybooks());
    } catch (error) {
      setLoadError(getFriendlyError(error, "error.LOAD_FAILED"));
    } finally {
      loadingRef.current = false;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialLoadStartedRef.current) return;
    initialLoadStartedRef.current = true;
    void loadData();
  }, [loadData]);

  const summary = useMemo(() => {
    const active = playbooks.filter((playbook) => playbook.active).length;
    return {
      total: playbooks.length,
      active,
      inactive: playbooks.length - active,
    };
  }, [playbooks]);

  const focusForm = () => {
    window.requestAnimationFrame(() => {
      document.getElementById("playbook-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
      document.getElementById("playbook-name")?.focus({ preventScroll: true });
    });
  };

  const openCreateForm = () => {
    setFormState({ mode: "create" });
    setNotice(undefined);
    setActionError(undefined);
    focusForm();
  };

  const openEditForm = (playbook: Playbook) => {
    setFormState({ mode: "edit", playbook });
    setNotice(undefined);
    setActionError(undefined);
    focusForm();
  };

  const handleSubmit = async (
    input: PlaybookCreateInput | PlaybookUpdateInput,
  ): Promise<PlaybookFormResult> => {
    if (!formState || isSaving) {
      return {
        success: false,
        error: { key: "error.CREATE_FAILED" },
      };
    }

    setIsSaving(true);
    setNotice(undefined);
    setActionError(undefined);

    try {
      if (formState.mode === "create") {
        const created = await createPlaybook(input);
        setPlaybooks((current) => sortPlaybooks([created, ...current]));
        setNotice({
          key: "playbook.notice.created",
          values: { name: created.name },
        });
      } else {
        const updated = await updatePlaybook(formState.playbook.id, input);
        setPlaybooks((current) =>
          sortPlaybooks(
            current.map((playbook) =>
              playbook.id === updated.id ? updated : playbook,
            ),
          ),
        );
        setNotice({
          key: "playbook.notice.updated",
          values: { name: updated.name },
        });
      }

      setFormState(undefined);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: getFriendlyError(
          error,
          formState.mode === "create" ? "error.CREATE_FAILED" : "error.UPDATE_FAILED",
        ),
      };
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (playbook: Playbook) => {
    if (updatingIds.has(playbook.id) || deletingIds.has(playbook.id)) return;

    setUpdatingIds((current) => new Set(current).add(playbook.id));
    setNotice(undefined);
    setActionError(undefined);

    try {
      const updated = await updatePlaybook(
        playbook.id,
        playbookToInput(playbook, !playbook.active),
      );
      setPlaybooks((current) =>
        sortPlaybooks(
          current.map((item) => (item.id === updated.id ? updated : item)),
        ),
      );
      if (formState?.mode === "edit" && formState.playbook.id === updated.id) {
        setFormState({ mode: "edit", playbook: updated });
      }
      setNotice({
        key: updated.active
          ? "playbook.notice.reactivated"
          : "playbook.notice.archived",
        values: { name: updated.name },
      });
    } catch (error) {
      setActionError(getFriendlyError(error, "error.UPDATE_FAILED"));
    } finally {
      setUpdatingIds((current) => removePendingId(current, playbook.id));
    }
  };

  const handleDelete = async (playbook: Playbook) => {
    if (deletingIds.has(playbook.id) || updatingIds.has(playbook.id)) return;

    setDeletingIds((current) => new Set(current).add(playbook.id));
    setNotice(undefined);
    setActionError(undefined);

    try {
      await deletePlaybook(playbook.id);
      setPlaybooks((current) =>
        current.filter((item) => item.id !== playbook.id),
      );
      if (formState?.mode === "edit" && formState.playbook.id === playbook.id) {
        setFormState(undefined);
      }
      setNotice({
        key: "playbook.notice.deleted",
        values: { name: playbook.name },
      });
    } catch (error) {
      setActionError(getFriendlyError(error, "error.DELETE_FAILED"));
    } finally {
      setDeletingIds((current) => removePendingId(current, playbook.id));
    }
  };

  const metrics = [
    { key: "total", label: t("playbook.summary.total"), value: summary.total },
    { key: "active", label: t("playbook.summary.active"), value: summary.active },
    { key: "inactive", label: t("playbook.summary.inactive"), value: summary.inactive },
  ];

  return (
    <>
      <PageHeader
        title={t("playbook.title")}
        description={t("playbook.description")}
        action={
          <button
            type="button"
            onClick={openCreateForm}
            disabled={isLoading || Boolean(loadError)}
            className="inline-flex w-fit items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            {t("playbook.addPlaybook")}
          </button>
        }
      />

      <main className="min-w-0 space-y-6 p-5 sm:p-8 lg:p-10">
        {notice ? (
          <div role="status" className="rounded-lg border border-teal-200 bg-white px-4 py-3 text-sm text-teal-800">
            {t(notice.key, notice.values)}
          </div>
        ) : null}

        {isLoading ? (
          <section aria-live="polite" aria-busy="true" className="flex min-h-72 items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <div>
              <LoaderCircle aria-hidden="true" className="mx-auto size-7 animate-spin text-teal-700" strokeWidth={1.8} />
              <p className="mt-3 text-sm font-medium text-slate-700">
                {t("playbook.loading")}
              </p>
            </div>
          </section>
        ) : loadError ? (
          <section role="alert" className="rounded-2xl border border-amber-200 bg-white px-6 py-10 text-center">
            <h2 className="text-base font-semibold text-slate-950">
              {t("playbook.loadFailedTitle")}
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
              {t(loadError.key, loadError.values)}
            </p>
            <button type="button" onClick={() => void loadData()} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800">
              <RefreshCw aria-hidden="true" className="size-4" strokeWidth={1.8} />
              {t("common.retry")}
            </button>
          </section>
        ) : (
          <>
            <section aria-label={t("playbook.summary.aria")} className="grid grid-cols-3 gap-3">
              {metrics.map((metric) => (
                <div key={metric.key} className="min-w-0 rounded-xl border border-slate-200 bg-white px-3 py-4 sm:px-5">
                  <p className="min-h-8 text-xs font-medium leading-4 text-slate-500 sm:min-h-0 sm:truncate">
                    {metric.label}
                  </p>
                  <p className="mt-2 text-xl font-semibold tracking-[-0.03em] text-slate-950 sm:text-2xl">
                    {metric.value}
                  </p>
                </div>
              ))}
            </section>

            {formState ? (
              <PlaybookForm
                key={formState.mode === "create" ? "create" : formState.playbook.id}
                mode={formState.mode}
                initialPlaybook={formState.mode === "edit" ? formState.playbook : undefined}
                isSaving={isSaving}
                onSubmit={handleSubmit}
                onCancel={() => setFormState(undefined)}
              />
            ) : null}

            {actionError ? (
              <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {t(actionError.key, actionError.values)}
              </div>
            ) : null}

            {playbooks.length === 0 ? (
              <PlaybookEmptyState onAdd={openCreateForm} />
            ) : (
              <PlaybookList
                playbooks={playbooks}
                updatingIds={updatingIds}
                deletingIds={deletingIds}
                onEdit={openEditForm}
                onToggleActive={handleToggleActive}
                onDelete={handleDelete}
              />
            )}
          </>
        )}
      </main>
    </>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Info, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { ResearchItemForm } from "@/components/research/research-item-form";
import { ResearchItemList } from "@/components/research/research-item-list";
import {
  clearLegacyResearchItems,
  readLegacyResearchItems,
} from "@/lib/research-items-legacy";
import {
  createMigratedResearchItems,
  createResearchItem,
  deleteResearchItem,
  listResearchItems,
  ResearchItemsError,
  updateResearchItemStatus,
} from "@/lib/research-items-supabase";
import type { ResearchItem, ResearchItemInput, ResearchStatus } from "@/types/research";
import { ERROR_TRANSLATION_KEYS } from "@/lib/app-errors";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey, TranslationValues } from "@/i18n/get-dictionary";

type Notice = {
  tone: "success" | "error";
  key: TranslationKey;
  values?: TranslationValues;
};

type MessageDescriptor = Omit<Notice, "tone">;

type MigrationResult = {
  items: ResearchItem[];
  notice?: Notice;
  retryMessage?: MessageDescriptor;
};

function sortByCreatedAt(items: ResearchItem[]): ResearchItem[] {
  return items.toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

function getMigrationIdentity(item: ResearchItem): string {
  return JSON.stringify([item.title, item.content, Date.parse(item.createdAt)]);
}

function getFriendlyErrorKey(error: unknown, fallback: TranslationKey): TranslationKey {
  return error instanceof ResearchItemsError
    ? ERROR_TRANSLATION_KEYS[error.code]
    : fallback;
}

async function migrateLegacyItems(cloudItems: ResearchItem[]): Promise<MigrationResult> {
  const legacy = readLegacyResearchItems();

  if (legacy.kind === "none") {
    return { items: cloudItems };
  }

  if (legacy.kind === "error") {
    return {
      items: cloudItems,
      retryMessage: { key: "research.migration.readFailed" },
    };
  }

  const knownItems = new Set(cloudItems.map(getMigrationIdentity));
  const itemsToMigrate = legacy.items.filter((item) => {
    const identity = getMigrationIdentity(item);
    if (knownItems.has(identity)) {
      return false;
    }

    knownItems.add(identity);
    return true;
  });

  let migratedItems: ResearchItem[] = [];

  try {
    migratedItems = await createMigratedResearchItems(itemsToMigrate);
  } catch (error) {
    return {
      items: cloudItems,
      retryMessage: {
        key: getFriendlyErrorKey(error, "error.MIGRATION_FAILED"),
      },
    };
  }

  const nextItems = sortByCreatedAt([...migratedItems, ...cloudItems]);

  if (!clearLegacyResearchItems(legacy.snapshot)) {
    return {
      items: nextItems,
      retryMessage: { key: "research.migration.cleanupFailed" },
    };
  }

  if (migratedItems.length === 0 && legacy.skippedCount === 0) {
    return { items: nextItems };
  }

  return {
    items: nextItems,
    notice: {
      tone: "success",
      key:
        legacy.skippedCount > 0
          ? "research.migration.successSkipped"
          : "research.migration.success",
      values: { count: migratedItems.length, skipped: legacy.skippedCount },
    },
  };
}

export function ResearchInboxPage() {
  const { t } = useTranslation();
  const [items, setItems] = useState<ResearchItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<TranslationKey>();
  const [migrationRetryMessage, setMigrationRetryMessage] = useState<MessageDescriptor>();
  const [notice, setNotice] = useState<Notice>();
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const [updatingStatusIds, setUpdatingStatusIds] = useState<Set<string>>(() => new Set());
  const loadingRef = useRef(false);
  const initialLoadStartedRef = useRef(false);

  const loadResearchData = useCallback(async () => {
    if (loadingRef.current) {
      return;
    }

    loadingRef.current = true;
    setIsLoading(true);
    setLoadError(undefined);
    setMigrationRetryMessage(undefined);
    setNotice(undefined);

    try {
      const cloudItems = await listResearchItems();
      const migration = await migrateLegacyItems(cloudItems);
      setItems(migration.items);
      setMigrationRetryMessage(migration.retryMessage);
      if (migration.notice) {
        setNotice(migration.notice);
      }
    } catch (error) {
      setLoadError(getFriendlyErrorKey(error, "error.LOAD_FAILED"));
    } finally {
      loadingRef.current = false;
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialLoadStartedRef.current) {
      return;
    }

    initialLoadStartedRef.current = true;
    void loadResearchData();
  }, [loadResearchData]);

  const focusForm = () => {
    document.getElementById("research-item-title")?.focus();
  };

  const handleSave = async (input: ResearchItemInput) => {
    if (isSaving) {
      return false;
    }

    setIsSaving(true);
    setNotice(undefined);

    try {
      const item = await createResearchItem(input);
      setItems((current) => [item, ...current]);
      setNotice({ tone: "success", key: "research.notice.saved" });
      return true;
    } catch (error) {
      setNotice({
        tone: "error",
        key: getFriendlyErrorKey(error, "error.CREATE_FAILED"),
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: ResearchStatus) => {
    const originalItem = items.find((item) => item.id === id);
    if (!originalItem || updatingStatusIds.has(id) || deletingIds.has(id)) {
      return;
    }

    setUpdatingStatusIds((current) => new Set(current).add(id));
    setNotice(undefined);
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, status, updatedAt: new Date().toISOString() } : item,
      ),
    );

    try {
      const updatedItem = await updateResearchItemStatus(id, status);
      setItems((current) =>
        current.map((item) => (item.id === id ? updatedItem : item)),
      );
    } catch (error) {
      setItems((current) =>
        current.map((item) => (item.id === id ? originalItem : item)),
      );
      setNotice({
        tone: "error",
        key: getFriendlyErrorKey(error, "research.error.statusRestore"),
      });
    } finally {
      setUpdatingStatusIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingIds.has(id) || updatingStatusIds.has(id)) {
      return;
    }

    setDeletingIds((current) => new Set(current).add(id));
    setNotice(undefined);

    try {
      await deleteResearchItem(id);
      setItems((current) => current.filter((item) => item.id !== id));
      setNotice({ tone: "success", key: "research.notice.deleted" });
    } catch (error) {
      setNotice({
        tone: "error",
        key: getFriendlyErrorKey(error, "research.error.deleteKeep"),
      });
    } finally {
      setDeletingIds((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });
    }
  };

  return (
    <>
      <PageHeader
        title={t("research.title")}
        description={t("research.description")}
        action={
          <button
            type="button"
            onClick={focusForm}
            disabled={isLoading || Boolean(loadError)}
            className="inline-flex w-fit items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            {t("research.addObservation")}
          </button>
        }
      />

      <div className="space-y-6 p-5 sm:p-8 lg:p-10">
        <section
          aria-label={t("research.inputNoticeAria")}
          className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/70 px-4 py-3.5 text-sm leading-6 text-teal-900 sm:px-5"
        >
          <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-teal-700" strokeWidth={1.8} />
          <p>{t("research.inputNotice")}</p>
        </section>

        {notice ? (
          <div
            role={notice.tone === "error" ? "alert" : "status"}
            className={`rounded-lg border px-4 py-3 text-sm ${
              notice.tone === "success"
                ? "border-teal-200 bg-white text-teal-800"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            {t(notice.key, notice.values)}
          </div>
        ) : null}

        {migrationRetryMessage ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
            <p>{t(migrationRetryMessage.key, migrationRetryMessage.values)}</p>
            <button
              type="button"
              onClick={() => void loadResearchData()}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-md border border-amber-300 bg-white px-3 py-1.5 font-medium transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
              {t("research.retryMigration")}
            </button>
          </div>
        ) : null}

        {isLoading ? (
          <section
            aria-live="polite"
            aria-busy="true"
            className="flex min-h-72 items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center"
          >
            <div>
              <LoaderCircle aria-hidden="true" className="mx-auto size-7 animate-spin text-teal-700" strokeWidth={1.8} />
              <p className="mt-3 text-sm font-medium text-slate-700">{t("research.loading")}</p>
            </div>
          </section>
        ) : loadError ? (
          <section className="rounded-2xl border border-amber-200 bg-white px-6 py-10 text-center" role="alert">
            <h2 className="text-base font-semibold text-slate-950">{t("research.loadFailedTitle")}</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">{t(loadError)}</p>
            <button
              type="button"
              onClick={() => void loadResearchData()}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800"
            >
              <RefreshCw aria-hidden="true" className="size-4" strokeWidth={1.8} />
              {t("research.retryLoad")}
            </button>
          </section>
        ) : (
          <>
            <ResearchItemForm onSave={handleSave} isSaving={isSaving} />
            <ResearchItemList
              items={items}
              deletingIds={deletingIds}
              updatingStatusIds={updatingStatusIds}
              onDelete={handleDelete}
              onStatusChange={handleStatusChange}
              onAddFirst={focusForm}
            />
          </>
        )}
      </div>
    </>
  );
}

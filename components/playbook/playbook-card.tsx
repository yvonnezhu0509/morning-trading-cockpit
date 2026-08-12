"use client";

import {
  Archive,
  ArchiveRestore,
  ChevronDown,
  ChevronUp,
  ListChecks,
  LoaderCircle,
  Pencil,
  ShieldX,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";
import type { Playbook } from "@/types/playbook";

type PlaybookCardProps = {
  playbook: Playbook;
  variant: "desktop" | "mobile";
  isExpanded: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
  onToggleExpanded: () => void;
  onEdit: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
};

const detailFields = [
  ["marketConditions", "playbook.field.marketConditions", "narrative"],
  ["entryCriteria", "playbook.field.entryCriteria", "rules"],
  ["invalidationConditions", "playbook.field.invalidationConditions", "rules"],
  ["managementRules", "playbook.field.managementRules", "rules"],
  ["riskRules", "playbook.field.riskRules", "rules"],
  ["mistakesToAvoid", "playbook.field.mistakesToAvoid", "rules"],
] as const satisfies ReadonlyArray<
  readonly [keyof Playbook, TranslationKey, "narrative" | "rules"]
>;

function DirectionBadge({ direction }: Pick<Playbook, "direction">) {
  const { t } = useTranslation();

  return (
    <span className="inline-flex rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">
      {t(`playbook.direction.${direction}`)}
    </span>
  );
}

function StatusBadge({ active }: Pick<Playbook, "active">) {
  const { t } = useTranslation();

  return (
    <span
      className={`inline-flex rounded-md px-2 py-1 text-xs font-semibold ${
        active
          ? "bg-sky-50 text-sky-700"
          : "bg-slate-100 text-slate-600"
      }`}
    >
      {t(active ? "playbook.status.active" : "playbook.status.inactive")}
    </span>
  );
}

function PlaybookDetails({ playbook }: { playbook: Playbook }) {
  const { t } = useTranslation();
  const populated = detailFields.filter(([field, , kind]) => {
    const value = playbook[field];
    return kind === "rules"
      ? Array.isArray(value) && value.length > 0
      : typeof value === "string" && Boolean(value.trim());
  });

  return (
    <div className="grid gap-x-7 gap-y-5 sm:grid-cols-2">
      {populated.map(([field, labelKey, kind]) => {
        const value = playbook[field];
        return (
          <section key={field} className="min-w-0">
            <h4 className="text-xs font-semibold text-slate-800">{t(labelKey)}</h4>
            {kind === "rules" && Array.isArray(value) ? (
              <ul className="mt-2 space-y-1.5 pl-4 text-sm leading-5 text-slate-600">
                {value.map((rule, index) => (
                  <li key={`${index}:${rule}`} className="list-disc break-words pl-0.5">
                    {rule}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                {String(value)}
              </p>
            )}
          </section>
        );
      })}
    </div>
  );
}

function ActionButtons({
  playbook,
  isUpdating,
  isDeleting,
  onEdit,
  onToggleActive,
  onDelete,
}: Pick<
  PlaybookCardProps,
  | "playbook"
  | "isUpdating"
  | "isDeleting"
  | "onEdit"
  | "onToggleActive"
  | "onDelete"
>) {
  const { t } = useTranslation();
  const disabled = isUpdating || isDeleting;

  return (
    <div className="grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100">
      <button
        type="button"
        onClick={onEdit}
        disabled={disabled}
        aria-label={t("playbook.action.editAria", { name: playbook.name })}
        className="inline-flex min-w-0 items-center justify-center gap-1.5 px-2 py-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Pencil aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.8} />
        <span className="truncate">{t("common.edit")}</span>
      </button>
      <button
        type="button"
        onClick={onToggleActive}
        disabled={disabled}
        aria-label={t(
          playbook.active
            ? "playbook.action.archiveAria"
            : "playbook.action.reactivateAria",
          { name: playbook.name },
        )}
        className="inline-flex min-w-0 items-center justify-center gap-1.5 px-2 py-3 text-xs font-medium text-teal-700 transition-colors hover:bg-teal-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isUpdating ? (
          <LoaderCircle aria-hidden="true" className="size-3.5 shrink-0 animate-spin" strokeWidth={1.8} />
        ) : playbook.active ? (
          <Archive aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.8} />
        ) : (
          <ArchiveRestore aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.8} />
        )}
        <span className="truncate">
          {isUpdating
            ? t("common.updating")
            : t(
                playbook.active
                  ? "playbook.action.archive"
                  : "playbook.action.reactivate",
              )}
        </span>
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={disabled}
        aria-label={t("playbook.action.deleteAria", { name: playbook.name })}
        className="inline-flex min-w-0 items-center justify-center gap-1.5 px-2 py-3 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isDeleting ? (
          <LoaderCircle aria-hidden="true" className="size-3.5 shrink-0 animate-spin" strokeWidth={1.8} />
        ) : (
          <Trash2 aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.8} />
        )}
        <span className="truncate">
          {isDeleting ? t("common.deleting") : t("common.delete")}
        </span>
      </button>
    </div>
  );
}

export function PlaybookCard({
  playbook,
  variant,
  isExpanded,
  isUpdating,
  isDeleting,
  onToggleExpanded,
  onEdit,
  onToggleActive,
  onDelete,
}: PlaybookCardProps) {
  const { locale, t } = useTranslation();
  const hasDetails = detailFields.some(([field, , kind]) => {
    const value = playbook[field];
    return kind === "rules"
      ? Array.isArray(value) && value.length > 0
      : typeof value === "string" && Boolean(value.trim());
  });
  const detailId = `playbook-${variant}-${playbook.id}-details`;
  const disclosureLabel = t(
    isExpanded
      ? "playbook.action.collapseDetails"
      : "playbook.action.expandDetails",
    { name: playbook.name },
  );
  const updatedAt = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(playbook.updatedAt));

  const counts = [
    {
      key: "entry",
      label: t("playbook.card.entryCount"),
      value: playbook.entryCriteria.length,
      icon: ListChecks,
    },
    {
      key: "invalidation",
      label: t("playbook.card.invalidationCount"),
      value: playbook.invalidationConditions.length,
      icon: ShieldX,
    },
    {
      key: "management",
      label: t("playbook.card.managementCount"),
      value: playbook.managementRules.length,
      icon: SlidersHorizontal,
    },
  ];

  return (
    <article className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="p-4 sm:p-5">
        <div className="flex min-w-0 items-start gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="break-words text-base font-semibold leading-6 text-slate-950">
              {playbook.name}
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              <DirectionBadge direction={playbook.direction} />
              <StatusBadge active={playbook.active} />
              {playbook.category ? (
                <span className="max-w-full truncate rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                  {playbook.category}
                </span>
              ) : null}
            </div>
          </div>
          {hasDetails ? (
            <button
              type="button"
              onClick={onToggleExpanded}
              aria-expanded={isExpanded}
              aria-controls={detailId}
              aria-label={disclosureLabel}
              className="shrink-0 rounded-lg border border-slate-200 p-2 text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-800"
            >
              {isExpanded ? (
                <ChevronUp aria-hidden="true" className="size-4" strokeWidth={1.8} />
              ) : (
                <ChevronDown aria-hidden="true" className="size-4" strokeWidth={1.8} />
              )}
            </button>
          ) : null}
        </div>

        <p className="mt-3 line-clamp-3 break-words text-sm leading-6 text-slate-600">
          {playbook.description}
        </p>

        <dl className="mt-4 grid grid-cols-3 divide-x divide-slate-100 border-y border-slate-100 py-3">
          {counts.map(({ key, label, value, icon: Icon }) => (
            <div key={key} className="min-w-0 px-2 first:pl-0 last:pr-0 sm:px-3">
              <dt className="flex items-center gap-1.5 text-[11px] font-medium leading-4 text-slate-500">
                <Icon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.7} />
                <span className="truncate">{label}</span>
              </dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums text-slate-900">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-3 text-xs text-slate-500">
          {t("playbook.card.updated", { date: updatedAt })}
        </p>
      </div>

      {hasDetails && isExpanded ? (
        <div id={detailId} className="border-t border-slate-100 bg-slate-50/60 p-4 sm:p-5">
          <PlaybookDetails playbook={playbook} />
        </div>
      ) : null}

      <ActionButtons
        playbook={playbook}
        isUpdating={isUpdating}
        isDeleting={isDeleting}
        onEdit={onEdit}
        onToggleActive={onToggleActive}
        onDelete={onDelete}
      />
    </article>
  );
}

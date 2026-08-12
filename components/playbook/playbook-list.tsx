"use client";

import { useMemo, useState } from "react";
import { FilterX, Search } from "lucide-react";
import { PlaybookCard } from "@/components/playbook/playbook-card";
import { useTranslation } from "@/hooks/use-translation";
import type { Playbook, PlaybookDirection } from "@/types/playbook";

type PlaybookListProps = {
  playbooks: Playbook[];
  updatingIds: ReadonlySet<string>;
  deletingIds: ReadonlySet<string>;
  onEdit: (playbook: Playbook) => void;
  onToggleActive: (playbook: Playbook) => Promise<void>;
  onDelete: (playbook: Playbook) => Promise<void>;
};

type StatusFilter = "all" | "active" | "inactive";
type DirectionFilter = "all" | PlaybookDirection;

const filterClassName =
  "mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

export function PlaybookList({
  playbooks,
  updatingIds,
  deletingIds,
  onEdit,
  onToggleActive,
  onDelete,
}: PlaybookListProps) {
  const { locale, t } = useTranslation();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [direction, setDirection] = useState<DirectionFilter>("all");
  const [category, setCategory] = useState("all");
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

  const categories = useMemo(() => {
    const byNormalizedName = new Map<string, string>();
    for (const playbook of playbooks) {
      if (!playbook.category) continue;
      const key = playbook.category.toLocaleLowerCase(locale);
      if (!byNormalizedName.has(key)) byNormalizedName.set(key, playbook.category);
    }
    return [...byNormalizedName.values()].toSorted((left, right) =>
      left.localeCompare(right, locale),
    );
  }, [locale, playbooks]);

  const filteredPlaybooks = useMemo(() => {
    const query = search.trim().toLocaleLowerCase(locale);
    const categoryQuery = category.toLocaleLowerCase(locale);

    return playbooks.filter((playbook) => {
      const searchable = [playbook.name, playbook.description, playbook.category ?? ""]
        .join("\n")
        .toLocaleLowerCase(locale);
      return (
        (!query || searchable.includes(query)) &&
        (status === "all" || playbook.active === (status === "active")) &&
        (direction === "all" || playbook.direction === direction) &&
        (category === "all" ||
          playbook.category?.toLocaleLowerCase(locale) === categoryQuery)
      );
    });
  }, [category, direction, locale, playbooks, search, status]);

  const hasFilters =
    search.trim() !== "" ||
    status !== "all" ||
    direction !== "all" ||
    category !== "all";

  const clearFilters = () => {
    setSearch("");
    setStatus("all");
    setDirection("all");
    setCategory("all");
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const confirmDelete = (playbook: Playbook) => {
    if (window.confirm(t("playbook.action.deleteConfirm", { name: playbook.name }))) {
      void onDelete(playbook);
    }
  };

  const renderCard = (playbook: Playbook, variant: "desktop" | "mobile") => (
    <PlaybookCard
      key={`${variant}-${playbook.id}`}
      playbook={playbook}
      variant={variant}
      isExpanded={expandedIds.has(playbook.id)}
      isUpdating={updatingIds.has(playbook.id)}
      isDeleting={deletingIds.has(playbook.id)}
      onToggleExpanded={() => toggleExpanded(playbook.id)}
      onEdit={() => onEdit(playbook)}
      onToggleActive={() => void onToggleActive(playbook)}
      onDelete={() => confirmDelete(playbook)}
    />
  );

  const leftColumn = filteredPlaybooks.filter((_, index) => index % 2 === 0);
  const rightColumn = filteredPlaybooks.filter((_, index) => index % 2 === 1);

  return (
    <section aria-labelledby="playbook-list-heading" className="min-w-0 space-y-4">
      <div>
        <h2 id="playbook-list-heading" className="text-lg font-semibold tracking-[-0.02em] text-slate-950">
          {t("playbook.list.title")}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {t("playbook.list.count", {
            filtered: filteredPlaybooks.length,
            total: playbooks.length,
          })}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.35fr)_minmax(140px,.7fr)_minmax(140px,.7fr)_minmax(160px,.8fr)_auto]">
          <label className="text-xs font-medium text-slate-500">
            {t("playbook.filter.search")}
            <span className="relative mt-1.5 block">
              <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" strokeWidth={1.8} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("playbook.filter.searchPlaceholder")}
                className={`${filterClassName} mt-0 pl-9`}
              />
            </span>
          </label>

          <FilterSelect label={t("playbook.filter.status")} value={status} onChange={(value) => setStatus(value as StatusFilter)}>
            <option value="all">{t("playbook.filter.allStatuses")}</option>
            <option value="active">{t("playbook.status.active")}</option>
            <option value="inactive">{t("playbook.status.inactive")}</option>
          </FilterSelect>

          <FilterSelect label={t("playbook.field.direction")} value={direction} onChange={(value) => setDirection(value as DirectionFilter)}>
            <option value="all">{t("playbook.filter.allDirections")}</option>
            <option value="long">{t("playbook.direction.long")}</option>
            <option value="short">{t("playbook.direction.short")}</option>
            <option value="both">{t("playbook.direction.both")}</option>
          </FilterSelect>

          <FilterSelect label={t("playbook.field.category")} value={category} onChange={setCategory}>
            <option value="all">{t("playbook.filter.allCategories")}</option>
            {categories.map((value) => (
              <option key={value.toLocaleLowerCase(locale)} value={value}>{value}</option>
            ))}
          </FilterSelect>

          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasFilters}
            className="mt-auto inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 sm:col-span-2 xl:col-span-1"
          >
            <FilterX aria-hidden="true" className="size-4" strokeWidth={1.8} />
            {t("common.clearFilters")}
          </button>
        </div>
      </div>

      {filteredPlaybooks.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-800">
            {t("playbook.filter.noResults")}
          </p>
          <button type="button" onClick={clearFilters} className="mt-3 text-sm font-medium text-teal-700 hover:text-teal-800">
            {t("common.clearFilters")}
          </button>
        </div>
      ) : (
        <>
          <div className="hidden grid-cols-2 items-start gap-4 xl:grid">
            <div className="space-y-4">{leftColumn.map((playbook) => renderCard(playbook, "desktop"))}</div>
            <div className="space-y-4">{rightColumn.map((playbook) => renderCard(playbook, "desktop"))}</div>
          </div>
          <div className="space-y-3 xl:hidden">
            {filteredPlaybooks.map((playbook) => renderCard(playbook, "mobile"))}
          </div>
        </>
      )}
    </section>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="text-xs font-medium text-slate-500">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className={filterClassName}>
        {children}
      </select>
    </label>
  );
}

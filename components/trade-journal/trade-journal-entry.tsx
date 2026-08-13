"use client";

import { Fragment } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  LoaderCircle,
  Pencil,
  Trash2,
} from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import {
  formatTradeDate,
  formatTradePercent,
  formatTradePnl,
  formatTradePrice,
  formatTradeQuantity,
} from "@/components/trade-journal/trade-journal-format";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";
import { calculateTradePerformance } from "@/lib/trade-journal";
import type { TradeJournalEntry as TradeJournalEntryType } from "@/types/trade-journal";
import type { Playbook } from "@/types/playbook";

type TradeJournalEntryProps = {
  entry: TradeJournalEntryType;
  linkedPlaybook?: Playbook;
  variant: "desktop" | "mobile";
  isExpanded: boolean;
  isDeleting: boolean;
  isSaving: boolean;
  onToggleExpanded: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

const narrativeFields = [
  ["thesis", "tradeJournal.field.thesis"],
  ["entryReason", "tradeJournal.field.entryReason"],
  ["exitReason", "tradeJournal.field.exitReason"],
  ["whatWentWell", "tradeJournal.field.whatWentWell"],
  ["whatWentWrong", "tradeJournal.field.whatWentWrong"],
  ["lesson", "tradeJournal.field.lesson"],
] as const satisfies ReadonlyArray<
  readonly [keyof TradeJournalEntryType, TranslationKey]
>;

function getPerformanceClassName(value: number | null): string {
  if (value === null || value === 0) return "text-slate-600";
  return value > 0 ? "text-emerald-700" : "text-rose-700";
}

function DirectionBadge({ direction }: { direction: TradeJournalEntryType["direction"] }) {
  const { t } = useTranslation();

  return (
    <span
      className={`inline-flex rounded-md px-2 py-1 text-xs font-semibold ${
        direction === "long"
          ? "bg-teal-50 text-teal-800"
          : "bg-rose-50 text-rose-700"
      }`}
    >
      {t(direction === "long" ? "tradeJournal.direction.long" : "tradeJournal.direction.short")}
    </span>
  );
}

function StatusBadge({ status }: { status: "open" | "closed" }) {
  const { t } = useTranslation();

  return (
    <span
      className={`inline-flex rounded-md px-2 py-1 text-xs font-semibold ${
        status === "open"
          ? "bg-sky-50 text-sky-700"
          : "bg-slate-100 text-slate-700"
      }`}
    >
      {t(status === "open" ? "tradeJournal.status.open" : "tradeJournal.status.closed")}
    </span>
  );
}

function PlaybookDisplay({
  entry,
  linkedPlaybook,
}: Pick<TradeJournalEntryProps, "entry" | "linkedPlaybook">) {
  const { t } = useTranslation();
  const snapshot = entry.playbookSnapshot;
  if (!snapshot) return <span className="text-slate-400">—</span>;

  return (
    <span className="inline-flex min-w-0 items-center gap-1.5" title={snapshot.name}>
      <BookOpen
        aria-hidden="true"
        className="size-3.5 shrink-0 text-teal-700"
        strokeWidth={1.8}
      />
      <span className="truncate text-xs font-medium text-slate-700">
        {snapshot.name}
      </span>
      {linkedPlaybook?.active === false ? (
        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
          {t("tradeJournal.playbook.archived")}
        </span>
      ) : null}
    </span>
  );
}

function EntryDetails({
  entry,
  linkedPlaybook,
}: Pick<TradeJournalEntryProps, "entry" | "linkedPlaybook">) {
  const { t } = useTranslation();
  const populated = narrativeFields.flatMap(([field, labelKey]) => {
    const value = entry[field];
    return typeof value === "string" && value.trim()
      ? [{ field, labelKey, value }]
      : [];
  });

  return (
    <dl className="grid gap-x-7 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
      {entry.playbookSnapshot ? (
        <div className="min-w-0">
          <dt className="text-xs font-semibold text-slate-700">
            {t("tradeJournal.field.playbook")}
          </dt>
          <dd className="mt-1 text-sm leading-6 text-slate-600">
            <PlaybookDisplay entry={entry} linkedPlaybook={linkedPlaybook} />
            <span className="mt-1 block text-xs text-slate-400">
              {[
                entry.playbookSnapshot.category,
                t(`playbook.direction.${entry.playbookSnapshot.direction}`),
              ].filter(Boolean).join(" · ")}
            </span>
          </dd>
        </div>
      ) : null}
      {populated.map(({ field, labelKey, value }) => (
        <div key={field} className="min-w-0">
          <dt className="text-xs font-semibold text-slate-700">{t(labelKey)}</dt>
          <dd className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ActionButtons({
  entry,
  isDeleting,
  isSaving,
  onEdit,
  onDelete,
  mobile = false,
}: Pick<
  TradeJournalEntryProps,
  "entry" | "isDeleting" | "isSaving" | "onEdit" | "onDelete"
> & { mobile?: boolean }) {
  const { t } = useTranslation();
  const disabled = isDeleting || isSaving;

  return (
    <div className={`flex items-center ${mobile ? "justify-stretch" : "justify-end gap-1"}`}>
      <button
        type="button"
        onClick={onEdit}
        disabled={disabled}
        aria-label={t("tradeJournal.action.editAria", { ticker: entry.ticker })}
        className={`${mobile ? "flex-1 justify-center border-r border-slate-200 py-3" : "rounded-md px-2 py-1.5"} inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {isSaving ? (
          <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" strokeWidth={1.8} />
        ) : (
          <Pencil aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        )}
        {isSaving ? t("common.saving") : t("common.edit")}
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={disabled}
        aria-label={t("tradeJournal.action.deleteAria", { ticker: entry.ticker })}
        className={`${mobile ? "flex-1 justify-center py-3" : "rounded-md px-2 py-1.5"} inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50`}
      >
        {isDeleting ? (
          <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" strokeWidth={1.8} />
        ) : (
          <Trash2 aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
        )}
        {isDeleting ? t("common.deleting") : t("common.delete")}
      </button>
    </div>
  );
}

export function TradeJournalEntry({
  entry,
  linkedPlaybook,
  variant,
  isExpanded,
  isDeleting,
  isSaving,
  onToggleExpanded,
  onEdit,
  onDelete,
}: TradeJournalEntryProps) {
  const { locale, t } = useTranslation();
  const performance = calculateTradePerformance(entry);
  const hasNarrative = narrativeFields.some(([field]) => {
    const value = entry[field];
    return typeof value === "string" && Boolean(value.trim());
  });
  const hasDetails = hasNarrative || entry.playbookSnapshot !== null;
  const detailId = `trade-journal-${variant}-${entry.id}-details`;
  const disclosureLabel = t(
    isExpanded
      ? "tradeJournal.action.collapseDetails"
      : "tradeJournal.action.expandDetails",
    { ticker: entry.ticker },
  );

  if (variant === "desktop") {
    return (
      <Fragment>
        <tr className="border-b border-slate-100 text-sm text-slate-700 last:border-b-0">
          <td className="px-4 py-3.5 align-middle">
            <div className="flex items-center gap-2">
              {hasDetails ? (
                <button
                  type="button"
                  onClick={onToggleExpanded}
                  aria-expanded={isExpanded}
                  aria-controls={detailId}
                  aria-label={disclosureLabel}
                  className="-ml-1 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  {isExpanded ? (
                    <ChevronUp aria-hidden="true" className="size-4" strokeWidth={1.8} />
                  ) : (
                    <ChevronDown aria-hidden="true" className="size-4" strokeWidth={1.8} />
                  )}
                </button>
              ) : (
                <span className="w-6" aria-hidden="true" />
              )}
              <span className="whitespace-nowrap text-slate-600">
                {formatTradeDate(entry.tradeDate, locale)}
              </span>
            </div>
          </td>
          <td className="px-3 py-3.5"><StockTickerLink ticker={entry.ticker} /></td>
          <td className="px-3 py-3.5"><DirectionBadge direction={entry.direction} /></td>
          <td className="px-3 py-3.5"><StatusBadge status={performance.status} /></td>
          <td className="px-3 py-3.5">
            <PlaybookDisplay entry={entry} linkedPlaybook={linkedPlaybook} />
          </td>
          <td className="whitespace-nowrap px-3 py-3.5 tabular-nums">{formatTradePrice(entry.entryPrice, locale)}</td>
          <td className="whitespace-nowrap px-3 py-3.5 tabular-nums">
            {entry.exitPrice === null ? "—" : formatTradePrice(entry.exitPrice, locale)}
          </td>
          <td className="px-3 py-3.5 tabular-nums">{formatTradeQuantity(entry.quantity, locale)}</td>
          <td className={`whitespace-nowrap px-3 py-3.5 font-medium tabular-nums ${getPerformanceClassName(performance.realizedPnl)}`}>
            {performance.realizedPnl === null ? "—" : formatTradePnl(performance.realizedPnl, locale)}
          </td>
          <td className={`whitespace-nowrap px-3 py-3.5 font-medium tabular-nums ${getPerformanceClassName(performance.returnPercent)}`}>
            {performance.returnPercent === null ? "—" : formatTradePercent(performance.returnPercent, locale)}
          </td>
          <td className="px-3 py-3.5">
            <ActionButtons
              entry={entry}
              isDeleting={isDeleting}
              isSaving={isSaving}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          </td>
        </tr>
        {hasDetails && isExpanded ? (
          <tr id={detailId} className="border-b border-slate-100 bg-slate-50/60">
            <td colSpan={11} className="px-5 py-5">
              <EntryDetails entry={entry} linkedPlaybook={linkedPlaybook} />
            </td>
          </tr>
        ) : null}
      </Fragment>
    );
  }

  return (
    <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3.5">
        <time dateTime={entry.tradeDate} className="mr-auto text-sm text-slate-600">
          {formatTradeDate(entry.tradeDate, locale)}
        </time>
        <StockTickerLink ticker={entry.ticker} className="text-sm" />
        <DirectionBadge direction={entry.direction} />
        <StatusBadge status={performance.status} />
        {hasDetails ? (
          <button
            type="button"
            onClick={onToggleExpanded}
            aria-expanded={isExpanded}
            aria-controls={detailId}
            aria-label={disclosureLabel}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            {isExpanded ? (
              <ChevronUp aria-hidden="true" className="size-4" strokeWidth={1.8} />
            ) : (
              <ChevronDown aria-hidden="true" className="size-4" strokeWidth={1.8} />
            )}
          </button>
        ) : null}
      </div>

      {entry.playbookSnapshot ? (
        <div className="border-b border-slate-100 px-4 py-2.5">
          <PlaybookDisplay entry={entry} linkedPlaybook={linkedPlaybook} />
        </div>
      ) : null}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-4 px-4 py-4 sm:grid-cols-5">
        <div>
          <dt className="text-xs font-medium text-slate-500">{t("tradeJournal.field.entry")}</dt>
          <dd className="mt-1 text-sm font-medium tabular-nums text-slate-800">{formatTradePrice(entry.entryPrice, locale)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">{t("tradeJournal.field.exit")}</dt>
          <dd className="mt-1 text-sm font-medium tabular-nums text-slate-800">{entry.exitPrice === null ? "—" : formatTradePrice(entry.exitPrice, locale)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">{t("tradeJournal.field.quantity")}</dt>
          <dd className="mt-1 text-sm font-medium tabular-nums text-slate-800">{formatTradeQuantity(entry.quantity, locale)}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">{t("tradeJournal.field.pnl")}</dt>
          <dd className={`mt-1 text-sm font-semibold tabular-nums ${getPerformanceClassName(performance.realizedPnl)}`}>
            {performance.realizedPnl === null ? "—" : formatTradePnl(performance.realizedPnl, locale)}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium text-slate-500">{t("tradeJournal.field.return")}</dt>
          <dd className={`mt-1 text-sm font-semibold tabular-nums ${getPerformanceClassName(performance.returnPercent)}`}>
            {performance.returnPercent === null ? "—" : formatTradePercent(performance.returnPercent, locale)}
          </dd>
        </div>
      </dl>

      <div className="border-t border-slate-100">
        <ActionButtons
          entry={entry}
          isDeleting={isDeleting}
          isSaving={isSaving}
          onEdit={onEdit}
          onDelete={onDelete}
          mobile
        />
      </div>

      {hasDetails && isExpanded ? (
        <div id={detailId} className="border-t border-slate-100 bg-slate-50/60 px-4 py-5">
          <EntryDetails entry={entry} linkedPlaybook={linkedPlaybook} />
        </div>
      ) : null}
    </article>
  );
}

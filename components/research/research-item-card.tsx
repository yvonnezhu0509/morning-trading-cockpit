"use client";

import { useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  LoaderCircle,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { StockTickerLink } from "@/components/stocks/stock-ticker-link";
import {
  getResearchDirectionLabelKey,
  getResearchSectorLabelKey,
  getResearchTypeLabelKey,
} from "@/lib/research-items";
import type { ResearchItem, ResearchStatus } from "@/types/research";
import { useTranslation } from "@/hooks/use-translation";

type ResearchItemCardProps = {
  item: ResearchItem;
  isDeleting: boolean;
  isUpdatingStatus: boolean;
  onDelete: (id: string) => void;
  onStatusChange: (status: ResearchStatus) => void;
};

function getSafeSourceUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function ResearchItemCard({
  item,
  isDeleting,
  isUpdatingStatus,
  onDelete,
  onStatusChange,
}: ResearchItemCardProps) {
  const { locale, t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const contentId = `research-item-${item.id}-details`;
  const contentSummary = item.content.length > 180 ? `${item.content.slice(0, 180).trim()}…` : item.content;
  const safeSourceUrl = item.sourceUrl ? getSafeSourceUrl(item.sourceUrl) : undefined;
  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
    [locale],
  );

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">{t("research.card.userInput")}</span>
            <span
              className={`rounded-md px-2 py-1 text-xs font-medium ${
                item.status === "unreviewed"
                  ? "bg-amber-50 text-amber-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {t(item.status === "unreviewed" ? "research.status.unreviewed" : "research.status.reviewed")}
            </span>
          </div>

          <h3 className="mt-3 break-words text-base font-semibold leading-6 text-slate-950 sm:text-lg">{item.title}</h3>
          <p className="mt-2 max-w-4xl break-words text-sm leading-6 text-slate-600">{contentSummary}</p>

          <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">{t("research.form.type")}</dt>
              <dd>{t(getResearchTypeLabelKey(item.itemType))}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt>{t("research.card.sector")}</dt>
              <dd className="text-slate-700">{t(getResearchSectorLabelKey(item.sector))}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt>{t("research.card.direction")}</dt>
              <dd className="text-slate-700">{t(getResearchDirectionLabelKey(item.direction))}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt>{t("research.card.confidence")}</dt>
              <dd className="font-medium text-slate-700">{item.confidence}/5</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <CalendarClock aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
              <dt className="sr-only">{t("research.card.createdAt")}</dt>
              <dd>{dateFormatter.format(new Date(item.createdAt))}</dd>
            </div>
          </dl>

          {item.tickers.length > 0 ? (
            <ul aria-label={t("research.card.tickersAria")} className="mt-4 flex flex-wrap gap-2">
              {item.tickers.map((ticker) => (
                <li key={ticker}>
                  <StockTickerLink
                    ticker={ticker}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold tracking-[0.04em] text-slate-700"
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-slate-100 pt-4 xl:border-l xl:border-t-0 xl:pl-5 xl:pt-0">
          <button
            type="button"
            aria-expanded={isExpanded}
            aria-controls={contentId}
            onClick={() => setIsExpanded((current) => !current)}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <ChevronDown
              aria-hidden="true"
              className={`size-4 transition-transform ${isExpanded ? "rotate-180" : ""}`}
              strokeWidth={1.8}
            />
            {isExpanded ? t("common.collapse") : t("common.expand")}
          </button>
          <button
            type="button"
            onClick={() =>
              onStatusChange(item.status === "unreviewed" ? "reviewed" : "unreviewed")
            }
            disabled={isUpdatingStatus || isDeleting}
            aria-label={t(item.status === "unreviewed" ? "research.card.markReviewedAria" : "research.card.markUnreviewedAria", { title: item.title })}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isUpdatingStatus ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={1.8} />
            ) : item.status === "unreviewed" ? (
              <CheckCircle2 aria-hidden="true" className="size-4" strokeWidth={1.8} />
            ) : (
              <RotateCcw aria-hidden="true" className="size-4" strokeWidth={1.8} />
            )}
            {isUpdatingStatus
              ? t("common.updating")
              : item.status === "unreviewed"
                ? t("research.card.markReviewed")
                : t("research.card.markUnreviewed")}
          </button>
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            disabled={isDeleting || isUpdatingStatus}
            aria-label={t("research.card.deleteAria", { title: item.title })}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDeleting ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={1.8} />
            ) : (
              <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.8} />
            )}
            {isDeleting ? t("common.deleting") : t("common.delete")}
          </button>
        </div>
      </div>

      {isExpanded ? (
        <div id={contentId} className="mt-5 grid gap-5 border-t border-slate-100 pt-5 lg:grid-cols-2">
          <div className="lg:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">{t("research.card.fullContent")}</h4>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.content}</p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">{t("research.card.sourceName")}</h4>
            <p className="mt-2 text-sm text-slate-700">{item.sourceName || t("common.noValue")}</p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">{t("research.card.sourceUrl")}</h4>
            {safeSourceUrl ? (
              <a
                href={safeSourceUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex max-w-full items-center gap-1.5 break-all text-sm font-medium text-teal-700 hover:text-teal-800"
              >
                {item.sourceUrl}
                <ExternalLink aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.8} />
              </a>
            ) : (
              <p className="mt-2 text-sm text-slate-700">{t("common.noValue")}</p>
            )}
          </div>
          <div className="lg:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">{t("research.card.aiQuestion")}</h4>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
              {item.aiQuestion || t("common.noValue")}
            </p>
          </div>
        </div>
      ) : null}
    </article>
  );
}

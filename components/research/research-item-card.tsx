"use client";

import { useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  LoaderCircle,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  getResearchDirectionLabel,
  getResearchSectorLabel,
  getResearchTypeLabel,
} from "@/lib/research-items";
import type { ResearchItem, ResearchStatus } from "@/types/research";

type ResearchItemCardProps = {
  item: ResearchItem;
  isDeleting: boolean;
  isUpdatingStatus: boolean;
  onDelete: (id: string) => void;
  onStatusChange: (status: ResearchStatus) => void;
};

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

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
  const [isExpanded, setIsExpanded] = useState(false);
  const contentId = `research-item-${item.id}-details`;
  const contentSummary = item.content.length > 180 ? `${item.content.slice(0, 180).trim()}…` : item.content;
  const safeSourceUrl = item.sourceUrl ? getSafeSourceUrl(item.sourceUrl) : undefined;

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">用户输入</span>
            <span
              className={`rounded-md px-2 py-1 text-xs font-medium ${
                item.status === "unreviewed"
                  ? "bg-amber-50 text-amber-800"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {item.status === "unreviewed" ? "待核验" : "已查看"}
            </span>
          </div>

          <h3 className="mt-3 break-words text-base font-semibold leading-6 text-slate-950 sm:text-lg">{item.title}</h3>
          <p className="mt-2 max-w-4xl break-words text-sm leading-6 text-slate-600">{contentSummary}</p>

          <dl className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">信息类型</dt>
              <dd>{getResearchTypeLabel(item.itemType)}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt>板块</dt>
              <dd className="text-slate-700">{getResearchSectorLabel(item.sector)}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt>方向</dt>
              <dd className="text-slate-700">{getResearchDirectionLabel(item.direction)}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt>个人可信度</dt>
              <dd className="font-medium text-slate-700">{item.confidence}/5</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <CalendarClock aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
              <dt className="sr-only">创建时间</dt>
              <dd>{dateFormatter.format(new Date(item.createdAt))}</dd>
            </div>
          </dl>

          {item.tickers.length > 0 ? (
            <ul aria-label="关联股票" className="mt-4 flex flex-wrap gap-2">
              {item.tickers.map((ticker) => (
                <li key={ticker} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold tracking-[0.04em] text-slate-700">
                  {ticker}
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
            {isExpanded ? "收起" : "展开"}
          </button>
          <button
            type="button"
            onClick={() =>
              onStatusChange(item.status === "unreviewed" ? "reviewed" : "unreviewed")
            }
            disabled={isUpdatingStatus || isDeleting}
            aria-label={item.status === "unreviewed" ? `将 ${item.title} 标为已查看` : `将 ${item.title} 改为待核验`}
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
              ? "更新中…"
              : item.status === "unreviewed"
                ? "标为已查看"
                : "改为待核验"}
          </button>
          <button
            type="button"
            onClick={() => onDelete(item.id)}
            disabled={isDeleting || isUpdatingStatus}
            aria-label={`删除 ${item.title}`}
            className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isDeleting ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={1.8} />
            ) : (
              <Trash2 aria-hidden="true" className="size-4" strokeWidth={1.8} />
            )}
            {isDeleting ? "删除中…" : "删除"}
          </button>
        </div>
      </div>

      {isExpanded ? (
        <div id={contentId} className="mt-5 grid gap-5 border-t border-slate-100 pt-5 lg:grid-cols-2">
          <div className="lg:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">完整正文</h4>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.content}</p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">来源名称</h4>
            <p className="mt-2 text-sm text-slate-700">{item.sourceName || "未填写"}</p>
          </div>
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">来源链接</h4>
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
              <p className="mt-2 text-sm text-slate-700">未填写</p>
            )}
          </div>
          <div className="lg:col-span-2">
            <h4 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-400">希望 AI 核验什么</h4>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
              {item.aiQuestion || "未填写"}
            </p>
          </div>
        </div>
      ) : null}
    </article>
  );
}

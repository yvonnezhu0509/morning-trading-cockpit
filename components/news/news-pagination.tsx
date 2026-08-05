"use client";

import { useTranslation } from "@/hooks/use-translation";
import { ERROR_TRANSLATION_KEYS, type AppErrorCode } from "@/lib/app-errors";
import {
  NEWS_PAGE_SIZES,
  type NewsPageResult,
  type NewsPageSize,
} from "@/types/news";

type PageToken = number | "ellipsis";

export function getCompactPageTokens(currentPage: number, totalPages: number): PageToken[] {
  if (totalPages <= 0) return [];
  const pages = new Set([1, 2, totalPages - 1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  if (currentPage <= 3) pages.add(3);
  if (currentPage >= totalPages - 2) pages.add(totalPages - 2);
  const sorted = [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);
  const tokens: PageToken[] = [];
  sorted.forEach((page, index) => {
    if (index > 0 && page - sorted[index - 1] > 1) tokens.push("ellipsis");
    tokens.push(page);
  });
  return tokens;
}

type Props = {
  result: NewsPageResult;
  isLoading: boolean;
  errorCode?: AppErrorCode;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: NewsPageSize) => void;
  onRetry: () => void;
};

export function NewsPagination({ result, isLoading, errorCode, onPageChange, onPageSizeChange, onRetry }: Props) {
  const { t } = useTranslation();
  const start = result.totalCount === 0 ? 0 : (result.page - 1) * result.pageSize + 1;
  const end = Math.min(result.page * result.pageSize, result.totalCount);
  const tokens = getCompactPageTokens(result.page, result.totalPages);
  const buttonClass = "inline-flex min-h-8 min-w-8 items-center justify-center rounded-md border px-2 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-4 sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <label className="flex items-center gap-2">
            <span>{t("news.pagination.itemsPerPage")}</span>
            <select value={result.pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value) as NewsPageSize)} disabled={isLoading} className="rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 disabled:opacity-60">
              {NEWS_PAGE_SIZES.map((size) => <option key={size} value={size}>{t("news.pagination.pageSize", { count: size })}</option>)}
            </select>
          </label>
          <span>{t("news.pagination.range", { start, end, total: result.totalCount })}</span>
          {result.totalPages > 0 ? <span>{t("news.pagination.page")} {result.page} {t("news.pagination.of")} {result.totalPages}{t("news.pagination.pages")}</span> : null}
        </div>

        {result.totalPages > 0 ? (
          <nav aria-label={t("news.pagination.ariaLabel")} className="flex max-w-full flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => onPageChange(result.page - 1)} disabled={isLoading || result.page <= 1} className={`${buttonClass} border-slate-200 bg-white text-slate-700 hover:bg-slate-100`}>{t("news.pagination.previous")}</button>
            {tokens.map((token, index) => token === "ellipsis" ? <span key={`ellipsis-${index}`} aria-hidden="true" className="px-1 text-xs text-slate-400">…</span> : (
              <button key={token} type="button" onClick={() => onPageChange(token)} disabled={isLoading} aria-current={token === result.page ? "page" : undefined} aria-label={t("news.pagination.goToPage", { page: token })} className={`${buttonClass} ${token === result.page ? "border-teal-700 bg-teal-700 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"}`}>{token}</button>
            ))}
            <button type="button" onClick={() => onPageChange(result.page + 1)} disabled={isLoading || result.page >= result.totalPages} className={`${buttonClass} border-slate-200 bg-white text-slate-700 hover:bg-slate-100`}>{t("news.pagination.next")}</button>
          </nav>
        ) : null}
      </div>
      {errorCode ? <div className="mt-3 flex flex-wrap items-center gap-3" role="alert"><p className="text-sm text-rose-700">{t(ERROR_TRANSLATION_KEYS[errorCode])}</p><button type="button" onClick={onRetry} className="text-sm font-medium text-teal-700 hover:text-teal-900">{t("common.retry")}</button></div> : null}
    </div>
  );
}

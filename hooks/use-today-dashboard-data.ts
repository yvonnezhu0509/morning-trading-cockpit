"use client";

import { useCallback, useEffect, useState } from "react";
import type { Locale } from "@/i18n/config";
import {
  AiNewsInsightsClientError,
  requestAiNewsInsights,
} from "@/lib/ai-news-analysis/insights-client";
import type { AppErrorCode } from "@/lib/app-errors";
import {
  listRecentNewsItems,
  NewsClientError,
} from "@/lib/news/news-supabase-client";
import {
  getPremarketPlan,
  PremarketPlanError,
} from "@/lib/premarket-plan-supabase";
import {
  getTodayPlanCounts,
  selectTodayAiInsightEvents,
  selectTodayPlanFocusRows,
  selectTodayRecentNews,
  type TodayPlanCounts,
  type TodayPlanFocusRow,
} from "@/lib/today/dashboard";
import { NEWS_PAGE_SIZES, type NewsItem } from "@/types/news";
import type { AiNewsInsights, AiNewsTopEvent } from "@/types/ai-news-analysis";
import type { PremarketPlan } from "@/types/premarket-plan";

export type TodaySectionState<T> =
  | { status: "loading"; data: null; errorCode: null }
  | { status: "ready"; data: T; errorCode: null }
  | { status: "error"; data: null; errorCode: AppErrorCode };

export type TodayPlanData = {
  plan: PremarketPlan | null;
  counts: TodayPlanCounts;
  focusRows: TodayPlanFocusRow[];
};

export type TodayAiInsightsData = {
  insights: AiNewsInsights;
  topEvents: AiNewsTopEvent[];
};

export type TodayRecentNewsData = {
  items: NewsItem[];
  totalCount: number;
};

const loadingState = <T,>(): TodaySectionState<T> => ({
  status: "loading",
  data: null,
  errorCode: null,
});

type StoredSectionState<T> = {
  requestKey: string;
  data: T | null;
  errorCode: AppErrorCode | null;
};

function resolveSectionState<T>(
  stored: StoredSectionState<T>,
  requestKey: string,
): TodaySectionState<T> {
  if (stored.requestKey !== requestKey) return loadingState();
  if (stored.errorCode) {
    return { status: "error", data: null, errorCode: stored.errorCode };
  }
  if (stored.data !== null) {
    return { status: "ready", data: stored.data, errorCode: null };
  }
  return loadingState();
}

function useTodayPlan(todayDate: string) {
  const [retryNonce, setRetryNonce] = useState(0);
  const requestKey = `${todayDate}:${retryNonce}`;
  const [stored, setStored] = useState<StoredSectionState<TodayPlanData>>({
    requestKey: "",
    data: null,
    errorCode: null,
  });

  useEffect(() => {
    let active = true;

    void getPremarketPlan(todayDate)
      .then((plan) => {
        if (!active) return;
        setStored({
          requestKey,
          data: {
            plan,
            counts: plan
              ? getTodayPlanCounts(plan)
              : { total: 0, actionable: 0, eventRisk: 0 },
            focusRows: plan ? selectTodayPlanFocusRows(plan) : [],
          },
          errorCode: null,
        });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStored({
          requestKey,
          data: null,
          errorCode:
            error instanceof PremarketPlanError ? error.code : "LOAD_FAILED",
        });
      });

    return () => {
      active = false;
    };
  }, [requestKey, todayDate]);

  const retry = useCallback(() => {
    setRetryNonce((current) => current + 1);
  }, []);

  return { state: resolveSectionState(stored, requestKey), retry };
}

function useTodayAiInsights(todayDate: string, locale: Locale) {
  const [retryNonce, setRetryNonce] = useState(0);
  const requestKey = `${todayDate}:${locale}:${retryNonce}`;
  const [stored, setStored] = useState<StoredSectionState<TodayAiInsightsData>>({
    requestKey: "",
    data: null,
    errorCode: null,
  });

  useEffect(() => {
    const controller = new AbortController();

    void requestAiNewsInsights({ locale, signal: controller.signal })
      .then((insights) => {
        if (controller.signal.aborted) return;
        const topEvents = selectTodayAiInsightEvents(insights, todayDate);
        if (topEvents === null) {
          setStored({
            requestKey,
            data: null,
            errorCode: "AI_NEWS_INSIGHTS_LOAD_FAILED",
          });
          return;
        }
        setStored({
          requestKey,
          data: { insights, topEvents },
          errorCode: null,
        });
      })
      .catch((error: unknown) => {
        if (
          controller.signal.aborted ||
          (error instanceof Error && error.name === "AbortError")
        ) return;
        setStored({
          requestKey,
          data: null,
          errorCode:
            error instanceof AiNewsInsightsClientError
              ? error.code
              : "AI_NEWS_INSIGHTS_LOAD_FAILED",
        });
      });

    return () => {
      controller.abort();
    };
  }, [locale, requestKey, todayDate]);

  const retry = useCallback(() => {
    setRetryNonce((current) => current + 1);
  }, []);

  return { state: resolveSectionState(stored, requestKey), retry };
}

function useTodayRecentNews(todayDate: string) {
  const [retryNonce, setRetryNonce] = useState(0);
  const requestKey = `${todayDate}:${retryNonce}`;
  const [stored, setStored] = useState<StoredSectionState<TodayRecentNewsData>>({
    requestKey: "",
    data: null,
    errorCode: null,
  });

  useEffect(() => {
    let active = true;

    void listRecentNewsItems({
      page: 1,
      pageSize: NEWS_PAGE_SIZES[0],
      tickerFilter: "",
      sourceFilter: "",
      onlyCurrentPacificDate: true,
      pacificDate: todayDate,
    })
      .then((result) => {
        if (!active) return;
        setStored({
          requestKey,
          data: {
            items: selectTodayRecentNews(result.items),
            totalCount: result.totalCount,
          },
          errorCode: null,
        });
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStored({
          requestKey,
          data: null,
          errorCode:
            error instanceof NewsClientError
              ? error.code
              : "NEWS_PAGINATION_FAILED",
        });
      });

    return () => {
      active = false;
    };
  }, [requestKey, todayDate]);

  const retry = useCallback(() => {
    setRetryNonce((current) => current + 1);
  }, []);

  return { state: resolveSectionState(stored, requestKey), retry };
}

export function useTodayDashboardData(input: {
  todayDate: string;
  locale: Locale;
}) {
  const plan = useTodayPlan(input.todayDate);
  const aiInsights = useTodayAiInsights(input.todayDate, input.locale);
  const recentNews = useTodayRecentNews(input.todayDate);

  return {
    plan: plan.state,
    aiInsights: aiInsights.state,
    recentNews: recentNews.state,
    retryPlan: plan.retry,
    retryAiInsights: aiInsights.retry,
    retryRecentNews: recentNews.retry,
  };
}

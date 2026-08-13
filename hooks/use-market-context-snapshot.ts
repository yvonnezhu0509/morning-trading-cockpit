"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFreshnessClock } from "@/hooks/use-freshness-clock";
import { useVisibilityAutoRefresh } from "@/hooks/use-visibility-auto-refresh";
import type { AppErrorCode } from "@/lib/app-errors";
import { MARKET_CONTEXT_AUTO_REFRESH_MS } from "@/lib/live-quotes/constants";
import {
  MarketContextClientError,
  mergeMarketContextSnapshots,
  requestMarketContext,
} from "@/lib/market-context/client";
import type { MarketContextSnapshot } from "@/types/market-context";

export type MarketContextSnapshotController = {
  snapshot: MarketContextSnapshot | undefined;
  isLoading: boolean;
  errorCode: AppErrorCode | undefined;
  refreshFailed: boolean;
  now: number;
  refresh: (force?: boolean) => Promise<void>;
};

export function useMarketContextSnapshot(): MarketContextSnapshotController {
  const [snapshot, setSnapshot] = useState<MarketContextSnapshot>();
  const [isLoading, setIsLoading] = useState(true);
  const [errorCode, setErrorCode] = useState<AppErrorCode>();
  const [refreshFailed, setRefreshFailed] = useState(false);
  const controllerRef = useRef<AbortController | undefined>(undefined);
  const requestIdRef = useRef(0);
  const snapshotRef = useRef<MarketContextSnapshot | undefined>(undefined);
  const now = useFreshnessClock();

  const refresh = useCallback(async (force = false) => {
    const requestId = ++requestIdRef.current;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsLoading(true);
    setRefreshFailed(false);
    if (!snapshotRef.current) setErrorCode(undefined);

    try {
      const nextSnapshot = await requestMarketContext({
        refresh: force,
        signal: controller.signal,
      });
      if (requestId !== requestIdRef.current) return;

      const merged = mergeMarketContextSnapshots(
        snapshotRef.current,
        nextSnapshot,
      );
      snapshotRef.current = merged.snapshot;
      setSnapshot(merged.snapshot);
      setRefreshFailed(merged.hadRefreshFailure);
      setErrorCode(undefined);
    } catch (error) {
      if (
        requestId !== requestIdRef.current ||
        (error instanceof Error && error.name === "AbortError")
      ) return;

      if (snapshotRef.current) {
        setRefreshFailed(true);
      } else {
        setErrorCode(
          error instanceof MarketContextClientError
            ? error.code
            : "MARKET_CONTEXT_FAILED",
        );
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
        controllerRef.current = undefined;
      }
    }
  }, []);

  useVisibilityAutoRefresh(
    useCallback(() => refresh(false), [refresh]),
    MARKET_CONTEXT_AUTO_REFRESH_MS,
    "market-context",
  );

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      controllerRef.current?.abort();
    };
  }, []);

  return {
    snapshot,
    isLoading,
    errorCode,
    refreshFailed,
    now,
    refresh,
  };
}

"use client";

import { useEffect, useRef } from "react";

export function useVisibilityAutoRefresh(
  refresh: () => Promise<void>,
  intervalMs: number,
  refreshKey: string,
): void {
  const refreshRef = useRef(refresh);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    let active = true;
    let inFlight = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const clearScheduledRefresh = () => {
      if (timeout !== undefined) clearTimeout(timeout);
      timeout = undefined;
    };

    const schedule = () => {
      clearScheduledRefresh();
      if (!active || document.visibilityState !== "visible") return;
      timeout = setTimeout(() => void run(), intervalMs);
    };

    const run = async () => {
      if (!active || inFlight || document.visibilityState !== "visible") return;
      inFlight = true;
      try {
        await refreshRef.current();
      } finally {
        inFlight = false;
        schedule();
      }
    };

    const handleVisibilityChange = () => {
      clearScheduledRefresh();
      if (document.visibilityState === "visible") void run();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    if (document.visibilityState === "visible") void run();

    return () => {
      active = false;
      clearScheduledRefresh();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [intervalMs, refreshKey]);
}

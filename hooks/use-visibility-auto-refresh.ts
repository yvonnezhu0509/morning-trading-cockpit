"use client";

import { useEffect, useRef } from "react";

export function useVisibilityAutoRefresh(
  refresh: () => Promise<void>,
  intervalMs: number,
  refreshKey: string,
): void {
  const refreshRef = useRef(refresh);
  const lastLifecycleKeyRef = useRef<string | undefined>(undefined);
  const runningRef = useRef<{ key: string; token: symbol } | undefined>(undefined);
  const pendingVisibleRefreshKeyRef = useRef<string | undefined>(undefined);
  const latestRunRef = useRef<((reason: "lifecycle" | "interval" | "visible" | "queued") => Promise<void>) | undefined>(undefined);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    let active = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const lifecycleKey = `${intervalMs}:${refreshKey}`;
    const isNewLifecycle = lastLifecycleKeyRef.current !== lifecycleKey;
    lastLifecycleKeyRef.current = lifecycleKey;

    const clearScheduledRefresh = () => {
      if (timeout !== undefined) clearTimeout(timeout);
      timeout = undefined;
    };

    const schedule = () => {
      clearScheduledRefresh();
      if (!active || document.visibilityState !== "visible") return;
      timeout = setTimeout(() => void run("interval"), intervalMs);
    };

    const run = async (reason: "lifecycle" | "interval" | "visible" | "queued") => {
      if (!active || document.visibilityState !== "visible") return;
      if (runningRef.current?.key === lifecycleKey) {
        if (reason === "visible") pendingVisibleRefreshKeyRef.current = lifecycleKey;
        return;
      }
      const token = Symbol(lifecycleKey);
      runningRef.current = { key: lifecycleKey, token };
      try {
        await refreshRef.current();
      } finally {
        if (runningRef.current?.token === token) runningRef.current = undefined;
        if (
          pendingVisibleRefreshKeyRef.current === lifecycleKey &&
          document.visibilityState === "visible"
        ) {
          pendingVisibleRefreshKeyRef.current = undefined;
          void latestRunRef.current?.("queued");
        } else if (active) {
          schedule();
        }
      }
    };
    latestRunRef.current = run;

    const handleVisibilityChange = () => {
      clearScheduledRefresh();
      if (document.visibilityState === "visible") void run("visible");
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    if (document.visibilityState === "visible") {
      if (isNewLifecycle) {
        void run("lifecycle");
      } else {
        schedule();
      }
    }

    return () => {
      active = false;
      clearScheduledRefresh();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [intervalMs, refreshKey]);
}

"use client";

import { useEffect, useRef } from "react";

type RefreshReason = "lifecycle" | "interval" | "visible" | "queued";

type KeyedCadenceClock = {
  now: () => number;
  setTimeout: (callback: () => void, delayMs: number) => unknown;
  clearTimeout: (timer: unknown) => void;
};

type KeyedCadenceRun = {
  token: symbol;
  forceWhenSettled: boolean;
};

const browserClock: KeyedCadenceClock = {
  now: () => Date.now(),
  setTimeout: (callback, delayMs) => setTimeout(callback, delayMs),
  clearTimeout: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
};

export class KeyedRefreshCadence {
  readonly intervalMs: number;
  private active = false;
  private visible = false;
  private currentKey = "";
  private timer: unknown;
  private nextDueByKey = new Map<string, number>();
  private runningByKey = new Map<string, KeyedCadenceRun>();
  private readonly refresh: (key: string, reason: RefreshReason) => Promise<void>;
  private readonly clock: KeyedCadenceClock;

  constructor(
    intervalMs: number,
    refresh: (key: string, reason: RefreshReason) => Promise<void>,
    clock: KeyedCadenceClock = browserClock,
  ) {
    this.intervalMs = intervalMs;
    this.refresh = refresh;
    this.clock = clock;
  }

  activate(visible: boolean): void {
    this.active = true;
    this.visible = visible;
    this.scheduleCurrent("lifecycle");
  }

  deactivate(): void {
    this.active = false;
    this.clearScheduledRefresh();
  }

  setKey(key: string): void {
    this.currentKey = key;
    this.clearScheduledRefresh();
    this.scheduleCurrent("lifecycle");
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.clearScheduledRefresh();
    if (visible && this.currentKey) this.startRefresh(this.currentKey, "visible", true);
  }

  private clearScheduledRefresh(): void {
    if (this.timer !== undefined) this.clock.clearTimeout(this.timer);
    this.timer = undefined;
  }

  private scheduleCurrent(reason: "lifecycle" | "interval"): void {
    if (!this.active || !this.visible || !this.currentKey) return;

    const key = this.currentKey;
    const nextDueAt = this.nextDueByKey.get(key);
    if (nextDueAt === undefined || nextDueAt <= this.clock.now()) {
      this.startRefresh(key, reason, false);
      return;
    }

    this.timer = this.clock.setTimeout(() => {
      this.timer = undefined;
      if (this.currentKey === key) this.startRefresh(key, "interval", false);
    }, nextDueAt - this.clock.now());
  }

  private startRefresh(key: string, reason: RefreshReason, force: boolean): void {
    if (!this.active || !this.visible || !key || this.currentKey !== key) return;

    const running = this.runningByKey.get(key);
    if (running) {
      if (force) running.forceWhenSettled = true;
      return;
    }

    this.clearScheduledRefresh();
    this.nextDueByKey.set(key, this.clock.now() + this.intervalMs);
    const token = Symbol(key);
    this.runningByKey.set(key, { token, forceWhenSettled: false });

    void this.refresh(key, reason).finally(() => {
      const settled = this.runningByKey.get(key);
      if (settled?.token !== token) return;
      this.runningByKey.delete(key);

      if (!this.active || !this.visible || this.currentKey !== key) return;
      if (settled.forceWhenSettled) {
        this.startRefresh(key, "queued", true);
      } else {
        this.scheduleCurrent("interval");
      }
    });
  }
}

type VisibilityAutoRefreshOptions = {
  preserveKeyCadence?: boolean;
};

export function useVisibilityAutoRefresh(
  refresh: () => Promise<void>,
  intervalMs: number,
  refreshKey: string,
  options: VisibilityAutoRefreshOptions = {},
): void {
  const refreshRef = useRef(refresh);
  const lastLifecycleKeyRef = useRef<string | undefined>(undefined);
  const runningRef = useRef<{ key: string; token: symbol } | undefined>(undefined);
  const pendingVisibleRefreshKeyRef = useRef<string | undefined>(undefined);
  const latestRunRef = useRef<((reason: RefreshReason) => Promise<void>) | undefined>(undefined);
  const keyedCadenceRef = useRef<KeyedRefreshCadence | undefined>(undefined);
  const preserveKeyCadence = options.preserveKeyCadence === true;

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    if (preserveKeyCadence) return;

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

    const run = async (reason: RefreshReason) => {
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
  }, [intervalMs, preserveKeyCadence, refreshKey]);

  useEffect(() => {
    if (!preserveKeyCadence) return;

    let cadence = keyedCadenceRef.current;
    if (!cadence || cadence.intervalMs !== intervalMs) {
      cadence?.deactivate();
      cadence = new KeyedRefreshCadence(
        intervalMs,
        () => refreshRef.current(),
      );
      keyedCadenceRef.current = cadence;
    }

    const handleVisibilityChange = () => {
      cadence.setVisible(document.visibilityState === "visible");
    };

    cadence.activate(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      cadence.deactivate();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [intervalMs, preserveKeyCadence]);

  useEffect(() => {
    if (!preserveKeyCadence) return;
    keyedCadenceRef.current?.setKey(refreshKey);
  }, [preserveKeyCadence, refreshKey]);
}

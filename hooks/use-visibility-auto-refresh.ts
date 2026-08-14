"use client";

import { useCallback, useEffect, useRef } from "react";

export type RefreshReason =
  | "lifecycle"
  | "interval"
  | "visible"
  | "manual"
  | "queued";

type RefreshClock = {
  now: () => number;
  setTimeout: (callback: () => void, delayMs: number) => unknown;
  clearTimeout: (timer: unknown) => void;
};

type KeyedCadenceRun = {
  token: symbol;
  forceWhenSettled: boolean;
};

const browserClock: RefreshClock = {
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
  private readonly clock: RefreshClock;

  constructor(
    intervalMs: number,
    refresh: (key: string, reason: RefreshReason) => Promise<void>,
    clock: RefreshClock = browserClock,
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

type CoordinatedRefreshRun = {
  token: symbol;
  force: boolean;
  promise: Promise<void>;
};

type PendingCoordinatedRefresh = {
  force: boolean;
  reason: "manual" | "visible";
};

export class CoordinatedRefreshCadence {
  readonly intervalMs: number;
  private active = false;
  private visible = false;
  private initialized = false;
  private timer: unknown;
  private nextDueAt: number | undefined;
  private running: CoordinatedRefreshRun | undefined;
  private pending: PendingCoordinatedRefresh | undefined;
  private readonly refresh: (
    force: boolean,
    reason: RefreshReason,
  ) => Promise<void>;
  private readonly clock: RefreshClock;

  constructor(
    intervalMs: number,
    refresh: (force: boolean, reason: RefreshReason) => Promise<void>,
    clock: RefreshClock = browserClock,
  ) {
    this.intervalMs = intervalMs;
    this.refresh = refresh;
    this.clock = clock;
  }

  activate(visible: boolean): void {
    this.active = true;
    this.visible = visible;
    if (!visible) return;

    if (!this.initialized) {
      this.initialized = true;
      void this.startRefresh("lifecycle", false);
      return;
    }

    if (this.running) return;
    if (this.startPendingRefresh()) return;
    this.scheduleCurrent();
  }

  deactivate(): void {
    this.active = false;
    this.clearScheduledRefresh();
  }

  setVisible(visible: boolean): void {
    if (this.visible === visible) return;
    this.visible = visible;
    this.clearScheduledRefresh();
    if (!this.active || !visible) return;

    if (!this.initialized) {
      this.initialized = true;
      void this.startRefresh("visible", false);
      return;
    }
    if (this.running) {
      void this.startRefresh("visible", false);
      return;
    }
    if (this.startPendingRefresh()) return;
    void this.startRefresh("visible", false);
  }

  requestRefresh(force = false): Promise<void> {
    if (!this.active || !this.visible) return Promise.resolve();
    return this.startRefresh("manual", force);
  }

  private clearScheduledRefresh(): void {
    if (this.timer !== undefined) this.clock.clearTimeout(this.timer);
    this.timer = undefined;
  }

  private scheduleCurrent(): void {
    this.clearScheduledRefresh();
    if (!this.active || !this.visible || this.running) return;

    if (this.nextDueAt === undefined || this.nextDueAt <= this.clock.now()) {
      void this.startRefresh("interval", false);
      return;
    }

    this.timer = this.clock.setTimeout(() => {
      this.timer = undefined;
      void this.startRefresh("interval", false);
    }, this.nextDueAt - this.clock.now());
  }

  private startPendingRefresh(): boolean {
    if (!this.pending) return false;
    const pending = this.pending;
    this.pending = undefined;
    void this.startRefresh(pending.reason, pending.force);
    return true;
  }

  private queueRefresh(reason: "manual" | "visible", force: boolean): void {
    if (force) {
      this.pending = { reason: "manual", force: true };
    } else if (!this.pending) {
      this.pending = { reason, force: false };
    }
  }

  private startRefresh(reason: RefreshReason, force: boolean): Promise<void> {
    if (!this.active || !this.visible) return Promise.resolve();

    if (this.running) {
      if (force && !this.running.force) {
        this.queueRefresh("manual", true);
      } else if (reason === "visible" && !this.running.force) {
        this.queueRefresh("visible", false);
      }
      return this.running.promise;
    }

    this.clearScheduledRefresh();
    const token = Symbol(reason);
    const promise = Promise.resolve().then(() => this.refresh(force, reason));
    this.running = { token, force, promise };
    void promise.then(
      () => this.finishRefresh(token),
      () => this.finishRefresh(token),
    );
    return promise;
  }

  private finishRefresh(token: symbol): void {
    if (this.running?.token !== token) return;
    this.running = undefined;
    this.nextDueAt = this.clock.now() + this.intervalMs;
    if (!this.active || !this.visible) return;
    if (this.startPendingRefresh()) return;
    this.scheduleCurrent();
  }
}

type VisibilityAutoRefreshOptions = {
  preserveKeyCadence?: boolean;
};

export function useVisibilityAutoRefresh(
  refresh: (force?: boolean) => Promise<void>,
  intervalMs: number,
  refreshKey: string,
  options: VisibilityAutoRefreshOptions = {},
): { refreshNow: (force?: boolean) => Promise<void> } {
  const refreshRef = useRef(refresh);
  const coordinatedCadenceRef = useRef<{
    lifecycleKey: string;
    cadence: CoordinatedRefreshCadence;
  } | undefined>(undefined);
  const keyedCadenceRef = useRef<KeyedRefreshCadence | undefined>(undefined);
  const preserveKeyCadence = options.preserveKeyCadence === true;

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    if (preserveKeyCadence) return;

    const lifecycleKey = `${intervalMs}:${refreshKey}`;
    let entry = coordinatedCadenceRef.current;
    if (!entry || entry.lifecycleKey !== lifecycleKey) {
      entry?.cadence.deactivate();
      entry = {
        lifecycleKey,
        cadence: new CoordinatedRefreshCadence(
          intervalMs,
          (force) => refreshRef.current(force),
        ),
      };
      coordinatedCadenceRef.current = entry;
    }
    const cadence = entry.cadence;

    const handleVisibilityChange = () => {
      cadence.setVisible(document.visibilityState === "visible");
    };

    cadence.activate(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      cadence.deactivate();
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
        () => refreshRef.current(false),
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

  const refreshNow = useCallback((force = false) => {
    if (preserveKeyCadence) return Promise.resolve();
    return coordinatedCadenceRef.current?.cadence.requestRefresh(force) ?? Promise.resolve();
  }, [preserveKeyCadence]);

  return { refreshNow };
}

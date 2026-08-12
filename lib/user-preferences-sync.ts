import type { Locale } from "@/i18n/config";

export type UserPreferencesSyncError = "load" | "save";

export type UserPreferencesSyncStatus =
  | "idle"
  | "loading"
  | "syncing"
  | "synced"
  | "error";

export type UserPreferencesSyncSnapshot = {
  userId: string | null;
  isReady: boolean;
  status: UserPreferencesSyncStatus;
  error: UserPreferencesSyncError | null;
};

type PersistedPreference = {
  locale: Locale;
};

type UserPreferencesSyncDependencies = {
  initialLocale: Locale;
  loadPreference: (userId: string) => Promise<PersistedPreference | null>;
  savePreference: (
    userId: string,
    locale: Locale,
  ) => Promise<PersistedPreference>;
  applyLocalLocale: (locale: Locale) => void;
};

type SaveOrigin = "bootstrap" | "manual" | "retry";

const INITIAL_SNAPSHOT: UserPreferencesSyncSnapshot = {
  userId: null,
  isReady: false,
  status: "idle",
  error: null,
};

export class UserPreferencesSyncController {
  private readonly dependencies: UserPreferencesSyncDependencies;
  private readonly listeners = new Set<() => void>();
  private snapshot: UserPreferencesSyncSnapshot = INITIAL_SNAPSHOT;
  private locale: Locale;
  private generation = 0;
  private interactionVersion = 0;
  private latestSaveVersion = 0;
  private loadStarted = false;
  private loadInFlight = false;
  private bootstrapStarted = false;
  private saveChain: Promise<void> = Promise.resolve();

  constructor(dependencies: UserPreferencesSyncDependencies) {
    this.dependencies = dependencies;
    this.locale = dependencies.initialLocale;
  }

  readonly getSnapshot = () => this.snapshot;

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  observeLocalLocale(locale: Locale) {
    this.locale = locale;
  }

  setUser(userId: string | null) {
    if (
      this.snapshot.userId === userId &&
      (userId !== null || this.snapshot.isReady)
    ) {
      return;
    }

    this.generation += 1;
    this.interactionVersion = 0;
    this.latestSaveVersion = 0;
    this.loadStarted = false;
    this.loadInFlight = false;
    this.bootstrapStarted = false;
    this.saveChain = Promise.resolve();

    if (userId === null) {
      this.updateSnapshot({
        userId: null,
        isReady: true,
        status: "idle",
        error: null,
      });
      return;
    }

    this.updateSnapshot({
      userId,
      isReady: false,
      status: "loading",
      error: null,
    });
    this.startLoad();
  }

  changeLocale(locale: Locale): boolean {
    if (locale === this.locale) {
      return false;
    }

    this.interactionVersion += 1;
    this.locale = locale;
    this.dependencies.applyLocalLocale(locale);

    const { userId } = this.snapshot;
    if (userId !== null) {
      this.queueSave(userId, locale, "manual", this.interactionVersion);
    }

    return true;
  }

  retry(): boolean {
    const { userId, error } = this.snapshot;
    if (userId === null || error === null) {
      return false;
    }

    if (error === "save") {
      this.queueSave(
        userId,
        this.locale,
        "retry",
        this.interactionVersion,
      );
      return true;
    }

    this.startLoad(true);
    return true;
  }

  private startLoad(force = false) {
    const { userId } = this.snapshot;
    if (
      userId === null ||
      this.loadInFlight ||
      (!force && this.loadStarted)
    ) {
      return;
    }

    this.loadStarted = true;
    this.loadInFlight = true;
    const generation = this.generation;
    const interactionVersion = this.interactionVersion;
    this.updateSnapshot({
      ...this.snapshot,
      isReady: false,
      status: "loading",
      error: null,
    });

    void this.dependencies
      .loadPreference(userId)
      .then((preference) => {
        if (!this.isCurrent(generation, userId)) {
          return;
        }

        this.loadInFlight = false;

        if (this.interactionVersion !== interactionVersion) {
          this.updateSnapshot({
            ...this.snapshot,
            isReady: true,
          });
          return;
        }

        if (preference !== null) {
          this.locale = preference.locale;
          this.dependencies.applyLocalLocale(preference.locale);
          this.updateSnapshot({
            userId,
            isReady: true,
            status: "idle",
            error: null,
          });
          return;
        }

        this.updateSnapshot({
          ...this.snapshot,
          isReady: true,
        });
        this.bootstrap(userId, generation);
      })
      .catch(() => {
        if (!this.isCurrent(generation, userId)) {
          return;
        }

        this.loadInFlight = false;
        if (this.interactionVersion !== interactionVersion) {
          this.updateSnapshot({
            ...this.snapshot,
            isReady: true,
          });
          return;
        }

        this.updateSnapshot({
          userId,
          isReady: true,
          status: "error",
          error: "load",
        });
      });
  }

  private bootstrap(userId: string, generation: number) {
    if (this.bootstrapStarted || !this.isCurrent(generation, userId)) {
      return;
    }

    this.bootstrapStarted = true;
    this.queueSave(userId, this.locale, "bootstrap", this.interactionVersion);
  }

  private queueSave(
    userId: string,
    locale: Locale,
    origin: SaveOrigin,
    interactionVersion: number,
  ) {
    const generation = this.generation;
    const saveVersion = ++this.latestSaveVersion;
    this.updateSnapshot({
      ...this.snapshot,
      status: "syncing",
      error: null,
    });

    this.saveChain = this.saveChain
      .catch(() => undefined)
      .then(async () => {
        if (!this.isCurrent(generation, userId)) {
          return;
        }

        try {
          await this.dependencies.savePreference(userId, locale);
        } catch {
          if (
            this.isCurrent(generation, userId) &&
            saveVersion === this.latestSaveVersion
          ) {
            this.updateSnapshot({
              userId,
              isReady: true,
              status: "error",
              error: "save",
            });
          }
          return;
        }

        if (
          !this.isCurrent(generation, userId) ||
          saveVersion !== this.latestSaveVersion
        ) {
          return;
        }

        const isCurrentManualLocale =
          interactionVersion === this.interactionVersion &&
          locale === this.locale;
        this.updateSnapshot({
          userId,
          isReady: true,
          status:
            origin === "bootstrap" || !isCurrentManualLocale
              ? "idle"
              : "synced",
          error: null,
        });
      });
  }

  private isCurrent(generation: number, userId: string) {
    return this.generation === generation && this.snapshot.userId === userId;
  }

  private updateSnapshot(snapshot: UserPreferencesSyncSnapshot) {
    this.snapshot = snapshot;
    this.listeners.forEach((listener) => listener());
  }
}

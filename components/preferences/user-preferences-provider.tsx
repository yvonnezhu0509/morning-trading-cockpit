"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { User } from "@supabase/supabase-js";
import { useTranslation } from "@/hooks/use-translation";
import {
  UserPreferencesContext,
  type AuthenticatedUserIdentity,
  type UserPreferencesAuthStatus,
} from "@/hooks/use-user-preferences";
import {
  getUserPreferencesForUser,
  upsertUserPreferencesForUser,
} from "@/lib/user-preferences-supabase";
import { UserPreferencesSyncController } from "@/lib/user-preferences-sync";
import { createClient } from "@/lib/supabase/client";

type AuthState = {
  status: UserPreferencesAuthStatus;
  user: AuthenticatedUserIdentity | null;
};

const INITIAL_AUTH_STATE: AuthState = {
  status: "loading",
  user: null,
};

function toUserIdentity(user: User | null): AuthenticatedUserIdentity | null {
  if (!user) return null;

  return {
    id: user.id,
    email:
      typeof user.email === "string" && user.email.trim()
        ? user.email.trim()
        : null,
  };
}

export function UserPreferencesProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { locale, isLocaleReady, setLocaleLocally } = useTranslation();
  const [supabase] = useState(() => createClient());
  const initialUserPromiseRef = useRef<
    ReturnType<typeof supabase.auth.getUser> | undefined
  >(undefined);
  const [authState, setAuthState] = useState<AuthState>(INITIAL_AUTH_STATE);
  const [controller] = useState(
    () =>
      new UserPreferencesSyncController({
        initialLocale: locale,
        loadPreference: (userId) =>
          getUserPreferencesForUser(supabase, userId),
        savePreference: (userId, nextLocale) =>
          upsertUserPreferencesForUser(supabase, userId, {
            locale: nextLocale,
          }),
        applyLocalLocale: setLocaleLocally,
      }),
  );
  const syncSnapshot = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot,
  );

  useEffect(() => {
    let active = true;
    let authEventVersion = 0;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") return;

      authEventVersion += 1;
      if (!active) return;

      const user = toUserIdentity(session?.user ?? null);
      setAuthState({
        status: user ? "authenticated" : "unauthenticated",
        user,
      });
    });

    initialUserPromiseRef.current ??= supabase.auth.getUser();
    const requestVersion = authEventVersion;

    void initialUserPromiseRef.current
      .then(({ data, error }) => {
        if (!active || requestVersion !== authEventVersion) return;

        if (error) {
          const isMissingSession =
            error.name === "AuthSessionMissingError" ||
            error.status === 401 ||
            error.status === 403;
          setAuthState({
            status: isMissingSession ? "unauthenticated" : "error",
            user: null,
          });
          return;
        }

        const user = toUserIdentity(data.user);
        setAuthState({
          status: user ? "authenticated" : "unauthenticated",
          user,
        });
      })
      .catch(() => {
        if (!active || requestVersion !== authEventVersion) return;
        setAuthState({ status: "error", user: null });
      });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    controller.observeLocalLocale(locale);
  }, [controller, locale]);

  useEffect(() => {
    if (!isLocaleReady || authState.status === "loading") {
      return;
    }

    controller.setUser(
      authState.status === "authenticated" ? authState.user?.id ?? null : null,
    );
  }, [
    authState.status,
    authState.user?.id,
    controller,
    isLocaleReady,
  ]);

  const changeLocale = useCallback(
    (nextLocale: typeof locale) => controller.changeLocale(nextLocale),
    [controller],
  );
  const retrySync = useCallback(() => controller.retry(), [controller]);

  const contextValue = useMemo(
    () => ({
      authStatus: authState.status,
      user: authState.user,
      isPreferenceReady: syncSnapshot.isReady,
      syncStatus: syncSnapshot.status,
      syncError: syncSnapshot.error,
      changeLocale,
      retrySync,
    }),
    [
      authState.status,
      authState.user,
      changeLocale,
      retrySync,
      syncSnapshot.error,
      syncSnapshot.isReady,
      syncSnapshot.status,
    ],
  );

  return (
    <UserPreferencesContext.Provider value={contextValue}>
      {children}
    </UserPreferencesContext.Provider>
  );
}

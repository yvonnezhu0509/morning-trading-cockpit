"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { SidebarNav } from "@/components/sidebar-nav";
import { useUserPreferences } from "@/hooks/use-user-preferences";
import {
  canRenderProtectedContent,
  resolveProtectedContentTransition,
} from "@/lib/auth/protected-content";

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { authStatus, user } = useUserPreferences();
  const lastAuthenticatedUserIdRef = useRef<string | undefined>(undefined);
  const isLoginRoute = pathname === "/login";

  useEffect(() => {
    if (isLoginRoute) return;

    const transition = resolveProtectedContentTransition(
      lastAuthenticatedUserIdRef.current,
      authStatus,
      user?.id,
    );
    lastAuthenticatedUserIdRef.current = transition.authenticatedUserId;

    if (transition.action === "redirect-to-login") {
      router.replace("/login");
      router.refresh();
    } else if (transition.action === "refresh-identity") {
      router.refresh();
    }
  }, [authStatus, isLoginRoute, router, user?.id]);

  if (isLoginRoute) {
    return <div className="min-h-screen bg-[#f5f7f8]">{children}</div>;
  }

  if (!canRenderProtectedContent(authStatus, user?.id)) {
    return <div className="min-h-screen bg-[#f5f7f8]" aria-busy="true" />;
  }

  return <ProtectedAppShell key={user.id}>{children}</ProtectedAppShell>;
}

function ProtectedAppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-[#f5f7f8]">
      <SidebarNav />
      <main className="min-h-screen pl-[72px] md:pl-60">
        <div className="mx-auto min-h-screen max-w-[1600px]">{children}</div>
      </main>
    </div>
  );
}

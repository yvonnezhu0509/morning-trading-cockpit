"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { SidebarNav } from "@/components/sidebar-nav";

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();

  if (pathname === "/login") {
    return <div className="min-h-screen bg-[#f5f7f8]">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-[#f5f7f8]">
      <SidebarNav />
      <main className="min-h-screen pl-[72px] md:pl-60">
        <div className="mx-auto min-h-screen max-w-[1600px]">{children}</div>
      </main>
    </div>
  );
}

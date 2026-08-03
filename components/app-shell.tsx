import type { ReactNode } from "react";
import { SidebarNav } from "@/components/sidebar-nav";

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="min-h-screen bg-[#f5f7f8]">
      <SidebarNav />
      <main className="min-h-screen pl-[72px] md:pl-60">
        <div className="mx-auto min-h-screen max-w-[1600px]">{children}</div>
      </main>
    </div>
  );
}

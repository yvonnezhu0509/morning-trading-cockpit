"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ChartNoAxesCombined,
  ChartColumnIncreasing,
  ClipboardList,
  FileSearch,
  LayoutDashboard,
  Newspaper,
  NotebookPen,
  Settings,
  Star,
  UserRound,
} from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { LanguageSelector } from "@/components/i18n/language-selector";
import { useUserPreferences } from "@/hooks/use-user-preferences";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";

const navigation = [
  { nameKey: "nav.today", href: "/", icon: LayoutDashboard },
  { nameKey: "nav.news", href: "/news", icon: Newspaper },
  { nameKey: "nav.researchInbox", href: "/research-inbox", icon: Newspaper },
  { nameKey: "nav.premarketPlan", href: "/premarket-plan", icon: ClipboardList },
  { nameKey: "nav.watchlist", href: "/watchlist", icon: Star },
  { nameKey: "nav.stockDetail", href: "/stock-detail", icon: FileSearch },
  { nameKey: "nav.playbook", href: "/playbook", icon: BookOpen },
  { nameKey: "nav.tradeJournal", href: "/trade-journal", icon: NotebookPen },
  { nameKey: "nav.performance", href: "/performance", icon: ChartColumnIncreasing },
  { nameKey: "nav.settings", href: "/settings", icon: Settings },
] as const satisfies ReadonlyArray<{ nameKey: TranslationKey; href: string; icon: typeof LayoutDashboard }>;

export function SidebarNav() {
  const pathname = usePathname();
  const { t } = useTranslation();
  const { user } = useUserPreferences();

  return (
    <aside className="fixed inset-y-0 left-0 z-20 flex w-[72px] flex-col border-r border-slate-200 bg-white md:w-60">
      <div className="flex h-24 items-center px-4 md:h-32 md:px-7">
        <Link href="/" className="flex items-center gap-3" aria-label={t("nav.homeAria")}>
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
            <ChartNoAxesCombined aria-hidden="true" className="size-5" strokeWidth={1.8} />
          </span>
          <span className="hidden text-[17px] font-semibold leading-[1.25] tracking-[-0.02em] text-slate-950 md:block">
            Morning
            <br />
            Trading Cockpit
          </span>
        </Link>
      </div>

      <nav aria-label={t("nav.mainAria")} className="min-h-0 flex-1 overflow-y-auto px-3 py-2 md:px-4">
        <ul className="space-y-1">
          {navigation.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            const name = t(item.nameKey);

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  title={name}
                  className={`flex h-11 items-center justify-center gap-3 rounded-lg text-sm font-medium transition-colors md:justify-start md:px-3 ${
                    isActive
                      ? "bg-teal-50 text-teal-800"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                  }`}
                >
                  <Icon aria-hidden="true" className="size-[19px] shrink-0" strokeWidth={1.75} />
                  <span className="hidden md:block">{name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-slate-200 p-3 md:p-4">
        <div className="mb-2 flex justify-center md:block">
          <LanguageSelector collapsed />
        </div>
        <div className="flex items-center justify-center gap-3 rounded-xl py-2 md:justify-start md:px-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <UserRound aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
          </span>
          <div className="hidden min-w-0 md:block">
            <p className="truncate text-sm font-medium text-slate-900">
              {user?.email ?? t("nav.account")}
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-500">{t("nav.personalWorkspace")}</p>
          </div>
        </div>
        <SignOutButton />
      </div>
    </aside>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/hooks/use-translation";

export function SignOutButton({
  variant = "sidebar",
}: {
  variant?: "sidebar" | "settings";
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  const handleSignOut = async () => {
    setIsLoading(true);
    setHasError(false);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();

      if (error) {
        setHasError(true);
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch {
      setHasError(true);
    } finally {
      setIsLoading(false);
    }
  };

  const isSettingsVariant = variant === "settings";

  return (
    <div className={isSettingsVariant ? "" : "mt-1"}>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={isLoading}
        aria-label={isLoading ? t("nav.signOutAriaLoading") : t("nav.signOut")}
        title={t("nav.signOut")}
        className={
          isSettingsVariant
            ? "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
            : "flex h-9 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-slate-500 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-60 md:justify-start md:px-2"
        }
      >
        {isLoading ? (
          <LoaderCircle aria-hidden="true" className="size-[17px] motion-safe:animate-spin" strokeWidth={1.8} />
        ) : (
          <LogOut aria-hidden="true" className="size-[17px]" strokeWidth={1.8} />
        )}
        <span className={isSettingsVariant ? "inline" : "hidden md:inline"}>
          {isLoading ? t("nav.signingOut") : t("nav.signOut")}
        </span>
      </button>
      {hasError ? (
        <p
          role="alert"
          className={`mt-2 text-xs leading-5 text-amber-700 ${
            isSettingsVariant ? "block" : "hidden px-2 md:block"
          }`}
        >
          {t("nav.signOutFailed")}
        </p>
      ) : null}
    </div>
  );
}

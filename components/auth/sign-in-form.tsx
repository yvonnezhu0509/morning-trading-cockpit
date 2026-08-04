"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogIn } from "lucide-react";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";

const inputClassName =
  "mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

function getSignInErrorKey(error: AuthError): TranslationKey {
  if (error.code === "invalid_credentials") {
    return "auth.error.invalidCredentials";
  }
  if (error.code === "email_not_confirmed") {
    return "auth.error.emailNotConfirmed";
  }
  if (error.code === "over_request_rate_limit" || error.status === 429) {
    return "auth.error.rateLimit";
  }
  return "auth.error.signInFailed";
}

export function SignInForm() {
  const router = useRouter();
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorKey, setErrorKey] = useState<TranslationKey>();
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorKey(undefined);

    if (password.length < 8) {
      setErrorKey("auth.error.passwordLengthRetry");
      return;
    }

    setIsLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorKey(getSignInErrorKey(error));
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setErrorKey("auth.error.authNetwork");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div id="sign-in-panel" role="tabpanel" aria-labelledby="sign-in-tab" className="pt-6">
      <form onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="sign-in-email" className="text-sm font-medium text-slate-800">
            {t("auth.email")}
          </label>
          <input
            id="sign-in-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            className={inputClassName}
          />
        </div>

        <div className="mt-5">
          <label htmlFor="sign-in-password" className="text-sm font-medium text-slate-800">
            {t("auth.password")}
          </label>
          <input
            id="sign-in-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={t("auth.passwordPlaceholder")}
            className={inputClassName}
          />
          <p className="mt-1.5 text-xs text-slate-400">{t("auth.passwordHelp")}</p>
        </div>

        {errorKey ? (
          <p role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-5 text-amber-900">
            {t(errorKey)}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isLoading}
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" strokeWidth={1.8} />
          ) : (
            <LogIn aria-hidden="true" className="size-4" strokeWidth={1.8} />
          )}
          {isLoading ? t("auth.signingIn") : t("auth.signIn")}
        </button>
      </form>
    </div>
  );
}

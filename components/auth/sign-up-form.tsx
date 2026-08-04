"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle, UserPlus } from "lucide-react";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";

const inputClassName =
  "mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

function getSignUpErrorKey(error: AuthError): TranslationKey {
  if (error.code === "weak_password") {
    return "auth.error.weakPassword";
  }
  if (error.code === "email_address_invalid") {
    return "auth.error.invalidEmail";
  }
  if (error.code === "over_email_send_rate_limit" || error.status === 429) {
    return "auth.error.emailRateLimit";
  }
  return "auth.error.signUpFailed";
}

export function SignUpForm() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorKey, setErrorKey] = useState<TranslationKey>();
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorKey(undefined);
    setIsSuccess(false);

    if (password.length < 8) {
      setErrorKey("auth.error.passwordLength");
      return;
    }
    if (password !== confirmPassword) {
      setErrorKey("auth.error.passwordMismatch");
      return;
    }

    setIsLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setErrorKey(getSignUpErrorKey(error));
        return;
      }

      setIsSuccess(true);
      setPassword("");
      setConfirmPassword("");
    } catch {
      setErrorKey("auth.error.authNetwork");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div id="sign-up-panel" role="tabpanel" aria-labelledby="sign-up-tab" className="pt-6">
      <form onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="sign-up-email" className="text-sm font-medium text-slate-800">
            {t("auth.email")}
          </label>
          <input
            id="sign-up-email"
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
          <label htmlFor="sign-up-password" className="text-sm font-medium text-slate-800">
            {t("auth.password")}
          </label>
          <input
            id="sign-up-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={t("auth.newPasswordPlaceholder")}
            className={inputClassName}
          />
          <p className="mt-1.5 text-xs text-slate-400">{t("auth.passwordHelp")}</p>
        </div>

        <div className="mt-5">
          <label htmlFor="sign-up-confirm-password" className="text-sm font-medium text-slate-800">
            {t("auth.confirmPassword")}
          </label>
          <input
            id="sign-up-confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            placeholder={t("auth.confirmPasswordPlaceholder")}
            className={inputClassName}
          />
        </div>

        {errorKey ? (
          <p role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-5 text-amber-900">
            {t(errorKey)}
          </p>
        ) : null}

        {isSuccess ? (
          <div role="status" className="mt-5 flex items-start gap-2.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-3 text-sm leading-5 text-teal-900">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.8} />
            <p>{t("auth.accountCreated")}</p>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={isLoading}
          className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isLoading ? (
            <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" strokeWidth={1.8} />
          ) : (
            <UserPlus aria-hidden="true" className="size-4" strokeWidth={1.8} />
          )}
          {isLoading ? t("auth.signingUp") : t("auth.signUp")}
        </button>
      </form>
    </div>
  );
}

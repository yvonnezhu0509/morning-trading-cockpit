"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, LogIn } from "lucide-react";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";
import {
  validateSignInFields,
  type AuthFieldError,
  type SignInFieldErrors,
} from "@/lib/auth/validation";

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

const VALIDATION_TRANSLATION_KEYS: Record<AuthFieldError, TranslationKey> = {
  "email-required": "auth.validation.emailRequired",
  "email-invalid": "auth.validation.emailInvalid",
  "password-required": "auth.validation.passwordRequired",
  "password-too-short": "auth.validation.passwordTooShort",
  "confirm-password-required": "auth.validation.confirmPasswordRequired",
  "password-mismatch": "auth.validation.passwordMismatch",
};

export function SignInForm() {
  const router = useRouter();
  const { t } = useTranslation();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<SignInFieldErrors>({});
  const [serverErrorKey, setServerErrorKey] = useState<TranslationKey>();
  const [isLoading, setIsLoading] = useState(false);

  function clearFieldError(field: keyof SignInFieldErrors) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setServerErrorKey(undefined);
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerErrorKey(undefined);
    const nextFieldErrors = validateSignInFields(email, password);
    setFieldErrors(nextFieldErrors);
    if (nextFieldErrors.email || nextFieldErrors.password) {
      if (nextFieldErrors.email) emailRef.current?.focus();
      else passwordRef.current?.focus();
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
        setServerErrorKey(getSignInErrorKey(error));
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setServerErrorKey("auth.error.authNetwork");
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
            ref={emailRef}
            id="sign-in-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearFieldError("email");
            }}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={fieldErrors.email ? "sign-in-email-error" : undefined}
            placeholder="name@example.com"
            className={inputClassName}
          />
          {fieldErrors.email ? (
            <p id="sign-in-email-error" className="mt-1.5 text-xs text-amber-700">
              {t(VALIDATION_TRANSLATION_KEYS[fieldErrors.email])}
            </p>
          ) : null}
        </div>

        <div className="mt-5">
          <label htmlFor="sign-in-password" className="text-sm font-medium text-slate-800">
            {t("auth.password")}
          </label>
          <input
            ref={passwordRef}
            id="sign-in-password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearFieldError("password");
            }}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? "sign-in-password-help sign-in-password-error" : "sign-in-password-help"}
            placeholder={t("auth.passwordPlaceholder")}
            className={inputClassName}
          />
          <p id="sign-in-password-help" className="mt-1.5 text-xs text-slate-400">{t("auth.passwordHelp")}</p>
          {fieldErrors.password ? (
            <p id="sign-in-password-error" className="mt-1.5 text-xs text-amber-700">
              {t(VALIDATION_TRANSLATION_KEYS[fieldErrors.password])}
            </p>
          ) : null}
        </div>

        {serverErrorKey ? (
          <p role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-5 text-amber-900">
            {t(serverErrorKey)}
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

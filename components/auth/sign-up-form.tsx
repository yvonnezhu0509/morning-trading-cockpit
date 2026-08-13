"use client";

import { useRef, useState } from "react";
import { CheckCircle2, LoaderCircle, UserPlus } from "lucide-react";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/hooks/use-translation";
import type { TranslationKey } from "@/i18n/get-dictionary";
import {
  validateSignUpFields,
  type AuthFieldError,
  type SignUpFieldErrors,
} from "@/lib/auth/validation";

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

const VALIDATION_TRANSLATION_KEYS: Record<AuthFieldError, TranslationKey> = {
  "email-required": "auth.validation.emailRequired",
  "email-invalid": "auth.validation.emailInvalid",
  "password-required": "auth.validation.passwordRequired",
  "password-too-short": "auth.validation.passwordTooShort",
  "confirm-password-required": "auth.validation.confirmPasswordRequired",
  "password-mismatch": "auth.validation.passwordMismatch",
};

export function SignUpForm() {
  const { t } = useTranslation();
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<SignUpFieldErrors>({});
  const [serverErrorKey, setServerErrorKey] = useState<TranslationKey>();
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  function clearFieldError(field: keyof SignUpFieldErrors) {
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
    setIsSuccess(false);

    const nextFieldErrors = validateSignUpFields(email, password, confirmPassword);
    setFieldErrors(nextFieldErrors);
    if (nextFieldErrors.email || nextFieldErrors.password || nextFieldErrors.confirmPassword) {
      if (nextFieldErrors.email) emailRef.current?.focus();
      else if (nextFieldErrors.password) passwordRef.current?.focus();
      else confirmPasswordRef.current?.focus();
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
        setServerErrorKey(getSignUpErrorKey(error));
        return;
      }

      setIsSuccess(true);
      setPassword("");
      setConfirmPassword("");
    } catch {
      setServerErrorKey("auth.error.authNetwork");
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
            ref={emailRef}
            id="sign-up-email"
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
            aria-describedby={fieldErrors.email ? "sign-up-email-error" : undefined}
            placeholder="name@example.com"
            className={inputClassName}
          />
          {fieldErrors.email ? (
            <p id="sign-up-email-error" className="mt-1.5 text-xs text-amber-700">
              {t(VALIDATION_TRANSLATION_KEYS[fieldErrors.email])}
            </p>
          ) : null}
        </div>

        <div className="mt-5">
          <label htmlFor="sign-up-password" className="text-sm font-medium text-slate-800">
            {t("auth.password")}
          </label>
          <input
            ref={passwordRef}
            id="sign-up-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearFieldError("password");
              if (fieldErrors.confirmPassword === "password-mismatch") {
                clearFieldError("confirmPassword");
              }
            }}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? "sign-up-password-help sign-up-password-error" : "sign-up-password-help"}
            placeholder={t("auth.newPasswordPlaceholder")}
            className={inputClassName}
          />
          <p id="sign-up-password-help" className="mt-1.5 text-xs text-slate-400">{t("auth.passwordHelp")}</p>
          {fieldErrors.password ? (
            <p id="sign-up-password-error" className="mt-1.5 text-xs text-amber-700">
              {t(VALIDATION_TRANSLATION_KEYS[fieldErrors.password])}
            </p>
          ) : null}
        </div>

        <div className="mt-5">
          <label htmlFor="sign-up-confirm-password" className="text-sm font-medium text-slate-800">
            {t("auth.confirmPassword")}
          </label>
          <input
            ref={confirmPasswordRef}
            id="sign-up-confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              clearFieldError("confirmPassword");
            }}
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
            aria-describedby={fieldErrors.confirmPassword ? "sign-up-confirm-password-error" : undefined}
            placeholder={t("auth.confirmPasswordPlaceholder")}
            className={inputClassName}
          />
          {fieldErrors.confirmPassword ? (
            <p id="sign-up-confirm-password-error" className="mt-1.5 text-xs text-amber-700">
              {t(VALIDATION_TRANSLATION_KEYS[fieldErrors.confirmPassword])}
            </p>
          ) : null}
        </div>

        {serverErrorKey ? (
          <p role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-5 text-amber-900">
            {t(serverErrorKey)}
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

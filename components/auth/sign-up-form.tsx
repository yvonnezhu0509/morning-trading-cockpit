"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle, UserPlus } from "lucide-react";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

const inputClassName =
  "mt-2 h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

function getSignUpErrorMessage(error: AuthError) {
  if (error.code === "weak_password") {
    return "密码强度不足，请使用至少 8 位且更难猜测的密码。";
  }
  if (error.code === "email_address_invalid") {
    return "请输入有效的邮箱地址。";
  }
  if (error.code === "over_email_send_rate_limit" || error.status === 429) {
    return "确认邮件发送过于频繁，请稍后再试。";
  }
  return "暂时无法创建账户，请稍后重试。";
}

export function SignUpForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string>();
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(undefined);
    setIsSuccess(false);

    if (password.length < 8) {
      setErrorMessage("密码至少需要 8 位。");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage("两次输入的密码不一致，请重新确认。");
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
        setErrorMessage(getSignUpErrorMessage(error));
        return;
      }

      setIsSuccess(true);
      setPassword("");
      setConfirmPassword("");
    } catch {
      setErrorMessage("暂时无法连接认证服务，请检查网络后重试。");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div id="sign-up-panel" role="tabpanel" aria-labelledby="sign-up-tab" className="pt-6">
      <form onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="sign-up-email" className="text-sm font-medium text-slate-800">
            邮箱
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
            密码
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
            placeholder="至少 8 位密码"
            className={inputClassName}
          />
          <p className="mt-1.5 text-xs text-slate-400">密码至少需要 8 位</p>
        </div>

        <div className="mt-5">
          <label htmlFor="sign-up-confirm-password" className="text-sm font-medium text-slate-800">
            确认密码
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
            placeholder="再次输入密码"
            className={inputClassName}
          />
        </div>

        {errorMessage ? (
          <p role="alert" className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-5 text-amber-900">
            {errorMessage}
          </p>
        ) : null}

        {isSuccess ? (
          <div role="status" className="mt-5 flex items-start gap-2.5 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-3 text-sm leading-5 text-teal-900">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.8} />
            <p>账户已创建。请检查邮箱并完成确认后再登录。</p>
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
          {isLoading ? "正在创建…" : "创建账户"}
        </button>
      </form>
    </div>
  );
}

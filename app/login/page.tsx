import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AuthPage } from "@/components/auth/auth-page";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE_NAME } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";

export async function generateMetadata(): Promise<Metadata> {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE_NAME)?.value;
  const locale = isLocale(cookieLocale) ? cookieLocale : DEFAULT_LOCALE;
  return { title: getDictionary(locale)["auth.metadataTitle"] };
}

type LoginPageProps = {
  searchParams: Promise<{ error?: string | string[] }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const error = Array.isArray(params.error) ? params.error[0] : params.error;

  return <AuthPage initialError={error === "confirmation_failed" ? "confirmation_failed" : undefined} />;
}

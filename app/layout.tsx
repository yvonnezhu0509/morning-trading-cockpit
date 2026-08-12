import type { Metadata } from "next";
import { cookies } from "next/headers";
import { AppShell } from "@/components/app-shell";
import { LanguageProvider } from "@/components/i18n/language-provider";
import { UserPreferencesProvider } from "@/components/preferences/user-preferences-provider";
import {
  DEFAULT_LOCALE,
  getLocaleConfig,
  isLocale,
  LOCALE_COOKIE_NAME,
} from "@/i18n/config";
import "./globals.css";

export const metadata: Metadata = {
  title: "Morning Trading Cockpit",
  description: "Premarket research and trading preparation workspace",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieLocale = (await cookies()).get(LOCALE_COOKIE_NAME)?.value;
  const hasLocaleCookie = isLocale(cookieLocale);
  const initialLocale = hasLocaleCookie ? cookieLocale : DEFAULT_LOCALE;

  return (
    <html lang={getLocaleConfig(initialLocale).htmlLang} className="h-full antialiased">
      <body className="min-h-full">
        <LanguageProvider
          initialLocale={initialLocale}
          useStorageFallback={cookieLocale === undefined}
        >
          <UserPreferencesProvider>
            <AppShell>{children}</AppShell>
          </UserPreferencesProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}

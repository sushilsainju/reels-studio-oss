import "@fontsource/mukta/400.css";
import "@fontsource/mukta/500.css";
import "@fontsource/mukta/600.css";
import "@fontsource/mukta/700.css";
import "@fontsource/fraunces/500.css";
import "@fontsource/fraunces/600.css";
import "@fontsource/tiro-devanagari-hindi/devanagari-400.css";
import "@fontsource/jetbrains-mono/500.css";
import "./globals.css";
import type { Metadata } from "next";
import { LangProvider } from "@/components/i18n";
import { BRAND_NAME } from "@/lib/brand";
import { env } from "@/lib/env";
import { dictFor } from "@/lib/i18n";
import { getLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = dictFor(await getLocale());
  return { metadataBase: new URL(env.appUrl), title: BRAND_NAME, description: t.landing.metaDescription };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body className="min-h-screen antialiased">
        <LangProvider locale={locale} t={dictFor(locale)}>{children}</LangProvider>
      </body>
    </html>
  );
}

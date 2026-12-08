import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { LocaleProvider } from "@/components/i18n/locale-provider";
import { LocaleRouterSync } from "@/components/i18n/locale-router-sync";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { getServerLocale } from "@/lib/i18n/server";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ClientFlow — AI-Assisted Multi-Tenant CRM & Project Workspace",
  description:
    "Turn unstructured client briefs into structured clients, projects, prioritized tasks, and live revenue analytics — backed by PostgreSQL RLS, RBAC, and Stripe subscriptions.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale } = await getServerLocale();

  return (
    <html
      lang={locale === "zh" ? "zh-Hans" : "en"}
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <ThemeProvider>
          <LocaleProvider initialLocale={locale}>
            <LocaleRouterSync serverLocale={locale} />
            {children}
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

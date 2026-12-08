import Link from "next/link";

import { LocaleToggle } from "@/components/i18n/locale-toggle";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { getServerLocale } from "@/lib/i18n/server";

/**
 * Public shell for the authentication pages.
 *
 * It contains no authorization logic: `/login` and `/register` decide for
 * themselves whether the current visitor may see them (a signed-in user is sent
 * to the application instead).
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { messages } = await getServerLocale();

  return (
    <div className="relative flex flex-1 flex-col">
      <div className="flex justify-end px-6 pt-4">
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <LocaleToggle />
        </div>
      </div>

      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md space-y-8">
          <header className="space-y-2 text-center">
            <Link href="/" className="text-2xl font-semibold tracking-tight">
              ClientFlow
            </Link>
            <p className="text-sm text-muted-foreground">{messages.auth.layoutSubtitle}</p>
          </header>

          {children}
        </div>
      </main>
    </div>
  );
}

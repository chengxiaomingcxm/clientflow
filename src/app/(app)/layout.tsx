import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { LocaleToggle } from "@/components/i18n/locale-toggle";
import { AppNav } from "@/components/layout/app-nav";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { DEFAULT_AUTHENTICATED_PATH, buildLoginPath } from "@/lib/auth/redirect";
import { PATHNAME_HEADER } from "@/lib/auth/request-path";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/auth/user";
import { getServerLocale } from "@/lib/i18n/server";

/**
 * 受保护应用外壳（服务端鉴权边界 + B2B SaaS 侧边栏布局）。
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [current, { messages }] = await Promise.all([getCurrentUser(), getServerLocale()]);

  if (current.status === "authenticated") {
    return (
      <AuthenticatedShell user={current.user} skipToMainLabel={messages.common.skipToMain}>
        {children}
      </AuthenticatedShell>
    );
  }

  const headerList = await headers();
  const requestedPath = headerList.get(PATHNAME_HEADER) ?? DEFAULT_AUTHENTICATED_PATH;

  redirect(buildLoginPath(requestedPath));
}

function AuthenticatedShell({
  user,
  skipToMainLabel,
  children,
}: {
  user: AuthenticatedUser;
  skipToMainLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1 flex-col md:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:ring-2 focus:ring-ring"
      >
        {skipToMainLabel}
      </a>

      {/* 桌面端左侧边栏 */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r bg-sidebar px-4 py-6 md:flex">
        <div className="space-y-8">
          <div className="flex items-center justify-between px-2.5">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 text-base font-semibold tracking-tight"
            >
              <span
                aria-hidden="true"
                className="flex size-6 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground shadow-xs"
              >
                CF
              </span>
              <span>ClientFlow</span>
            </Link>
            <div className="flex items-center gap-0.5">
              <ThemeToggle />
              <LocaleToggle />
            </div>
          </div>

          <AppNav variant="sidebar" />
        </div>

        <div className="space-y-3 border-t pt-4">
          <p
            className="truncate px-2.5 text-xs text-muted-foreground"
            title={user.email ?? undefined}
          >
            {user.email}
          </p>
          <div className="px-2">
            <SignOutButton />
          </div>
        </div>
      </aside>

      {/* 移动端顶部导航条 */}
      <header className="border-b bg-sidebar md:hidden">
        <div className="space-y-3 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 font-semibold tracking-tight"
            >
              <span
                aria-hidden="true"
                className="flex size-6 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground"
              >
                CF
              </span>
              <span>ClientFlow</span>
            </Link>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <LocaleToggle />
              <SignOutButton />
            </div>
          </div>

          <AppNav variant="mobile" />
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-6 py-8 md:py-10">
        {children}
      </main>
    </div>
  );
}

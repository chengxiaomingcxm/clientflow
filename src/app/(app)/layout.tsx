import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { LocaleToggle } from "@/components/i18n/locale-toggle";
import { AppNav } from "@/components/layout/app-nav";
import { DEFAULT_AUTHENTICATED_PATH, buildLoginPath } from "@/lib/auth/redirect";
import { PATHNAME_HEADER } from "@/lib/auth/request-path";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/auth/user";

/**
 * 受保护应用外壳（服务端鉴权边界 + B2B SaaS 侧边栏布局）。
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const current = await getCurrentUser();

  if (current.status === "authenticated") {
    return <AuthenticatedShell user={current.user}>{children}</AuthenticatedShell>;
  }

  const headerList = await headers();
  const requestedPath = headerList.get(PATHNAME_HEADER) ?? DEFAULT_AUTHENTICATED_PATH;

  redirect(buildLoginPath(requestedPath));
}

function AuthenticatedShell({
  user,
  children,
}: {
  user: AuthenticatedUser;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1 flex-col md:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>

      {/* 桌面端左侧边栏 */}
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r bg-muted/20 px-4 py-6 md:flex">
        <div className="space-y-8">
          <div className="flex items-center justify-between px-2.5">
            <Link href="/dashboard" className="text-base font-semibold tracking-tight">
              ClientFlow
            </Link>
            <LocaleToggle />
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
      <header className="border-b md:hidden">
        <div className="space-y-3 px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <Link href="/dashboard" className="font-semibold tracking-tight">
              ClientFlow
            </Link>
            <div className="flex items-center gap-2">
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

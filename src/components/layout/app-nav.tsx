"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useLocale } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", key: "dashboard" },
  { href: "/ai-intake", key: "aiIntake" },
  { href: "/clients", key: "clients" },
  { href: "/projects", key: "projects" },
  { href: "/tasks", key: "tasks" },
  { href: "/settings", key: "settings" },
] as const;

/** 受保护应用外壳主导航栏，支持当前路由高亮、`aria-current="page"` 与中英文切换。 */
export function AppNav() {
  const pathname = usePathname();
  const { messages } = useLocale();

  return (
    <nav aria-label="Main" className="flex flex-wrap items-center gap-1 sm:gap-2">
      {NAV_ITEMS.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "rounded-md px-2.5 py-1 text-sm transition-colors",
              isActive
                ? "bg-muted font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {messages.nav[item.key]}
          </Link>
        );
      })}
    </nav>
  );
}

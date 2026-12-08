"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useLocale, writeLocaleCookie } from "@/components/i18n/locale-provider";
import type { Locale } from "@/lib/i18n/messages";

/**
 * 根布局语言路由同步器。
 *
 * 将语言切换与旧版 `localStorage` 语言偏好同步到 Cookie，并触发 `router.refresh()`
 * 让所有 Server Components 立即按最新语言重新渲染；将其从 `LocaleProvider` 中独立出来，
 * 避免未挂载 Next.js App Router 上下文的 Vitest 组件单测报错。
 */
export function LocaleRouterSync({ serverLocale }: { serverLocale: Locale }) {
  const { locale } = useLocale();
  const router = useRouter();
  const lastServerLocaleRef = useRef<Locale>(serverLocale);

  useEffect(() => {
    if (locale !== lastServerLocaleRef.current) {
      lastServerLocaleRef.current = locale;
      writeLocaleCookie(locale);
      router.refresh();
    }
  }, [locale, router]);

  return null;
}

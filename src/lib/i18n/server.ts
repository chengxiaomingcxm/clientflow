import "server-only";

import { cookies } from "next/headers";

import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  MESSAGES,
  parseLocale,
  type AppMessages,
  type Locale,
} from "@/lib/i18n/messages";

/**
 * 服务端语言读取工具（Next.js 16 异步 `cookies()`）。
 *
 * 读取客户端写入的 `clientflow-locale` Cookie，供 Server Components 渲染与当前选择一致的语言；
 * 未设置时默认回退为英文 `en`，确保零破坏兼容。
 */
export async function getServerLocale(): Promise<{ locale: Locale; messages: AppMessages }> {
  const cookieStore = await cookies();
  const locale = parseLocale(cookieStore.get(LOCALE_COOKIE_NAME)?.value) ?? DEFAULT_LOCALE;
  return {
    locale,
    messages: MESSAGES[locale],
  };
}

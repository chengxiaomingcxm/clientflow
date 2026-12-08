"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";

import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  LOCALE_STORAGE_KEY,
  MESSAGES,
  parseLocale,
  type AppMessages,
  type Locale,
} from "@/lib/i18n/messages";

/**
 * 全局语言状态 Provider（默认英文 `en`，基于 React 19 `useSyncExternalStore` 同步 `localStorage` 与 Cookie）。
 *
 * 服务端快照固定为 `initialLocale`（来自服务端 Cookie 或默认 `en`），避免 SSR/CSR Hydration 不一致，
 * 同时支持跨组件与跨标签页实时响应语言切换。
 */

type LocaleContextValue = {
  locale: Locale;
  messages: AppMessages;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
};

const FALLBACK_CONTEXT: LocaleContextValue = {
  locale: DEFAULT_LOCALE,
  messages: MESSAGES[DEFAULT_LOCALE],
  setLocale: () => {},
  toggleLocale: () => {},
};

const LocaleContext = createContext<LocaleContextValue>(FALLBACK_CONTEXT);

const LOCALE_CHANGE_EVENT = "clientflow:locale-change";

function readCookieLocale(): Locale | null {
  if (typeof document === "undefined") {
    return null;
  }
  try {
    const prefix = `${LOCALE_COOKIE_NAME}=`;
    for (const part of document.cookie.split(";")) {
      const trimmed = part.trim();
      if (trimmed.startsWith(prefix)) {
        return parseLocale(decodeURIComponent(trimmed.slice(prefix.length)));
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function writeLocaleCookie(next: Locale): void {
  if (typeof document === "undefined") {
    return;
  }
  try {
    document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    // 忽略受限环境下的 Cookie 写入异常
  }
}

function readStoredLocale(fallback: Locale): Locale {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const saved = parseLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
    if (saved) {
      return saved;
    }
  } catch {
    // 隐私模式下忽略 localStorage 读取异常
  }
  return readCookieLocale() ?? fallback;
}

function subscribeLocaleStore(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === LOCALE_STORAGE_KEY) {
      callback();
    }
  };

  window.addEventListener("storage", onStorage);
  window.addEventListener(LOCALE_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LOCALE_CHANGE_EVENT, callback);
  };
}

function writeStoredLocale(next: Locale): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    // 隐私模式或受限环境下忽略写入异常
  }
  writeLocaleCookie(next);
  window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT));
}

export function LocaleProvider({
  children,
  initialLocale = DEFAULT_LOCALE,
}: {
  children: React.ReactNode;
  initialLocale?: Locale;
}) {
  const locale = useSyncExternalStore(
    subscribeLocaleStore,
    () => readStoredLocale(initialLocale),
    () => initialLocale,
  );

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale === "zh" ? "zh-Hans" : "en";
    }
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    writeStoredLocale(next);
  }, []);

  const toggleLocale = useCallback(() => {
    const current = readStoredLocale(initialLocale);
    writeStoredLocale(current === "en" ? "zh" : "en");
  }, [initialLocale]);

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      messages: MESSAGES[locale],
      setLocale,
      toggleLocale,
    }),
    [locale, setLocale, toggleLocale],
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

/** 获取当前语言、翻译字典与切换方法（在未包裹 Provider 的单测中优雅回退英文）。 */
export function useLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}

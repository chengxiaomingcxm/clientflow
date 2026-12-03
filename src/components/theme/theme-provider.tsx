"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from "react";

/**
 * 全局亮色 / 暗黑主题 Provider（基于 React 19 `useSyncExternalStore` 同步 `localStorage`）。
 *
 * 服务端快照固定为 `light`，避免 SSR/CSR Hydration 不一致，
 * 并通过 `<html class="dark">` 驱动 Tailwind v4 `@custom-variant dark`。
 */

export type Theme = "light" | "dark";

export const DEFAULT_THEME: Theme = "light";
export const THEME_STORAGE_KEY = "clientflow:theme";
const THEME_CHANGE_EVENT = "clientflow:theme-change";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (next: Theme) => void;
  toggleTheme: () => void;
};

const FALLBACK_CONTEXT: ThemeContextValue = {
  theme: DEFAULT_THEME,
  setTheme: () => {},
  toggleTheme: () => {},
};

const ThemeContext = createContext<ThemeContextValue>(FALLBACK_CONTEXT);

function readStoredTheme(fallback: Theme): Theme {
  if (typeof window === "undefined") {
    return fallback;
  }
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
    if (typeof window.matchMedia === "function") {
      return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function subscribeThemeStore(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      callback();
    }
  };

  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
  };
}

function writeStoredTheme(next: Theme): void {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // 隐私模式或受限环境下忽略写入异常
  }
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export function ThemeProvider({
  children,
  initialTheme = DEFAULT_THEME,
}: {
  children: React.ReactNode;
  initialTheme?: Theme;
}) {
  const theme = useSyncExternalStore(
    subscribeThemeStore,
    () => readStoredTheme(initialTheme),
    () => initialTheme,
  );

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", theme === "dark");
    }
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    writeStoredTheme(next);
  }, []);

  const toggleTheme = useCallback(() => {
    const current = readStoredTheme(initialTheme);
    writeStoredTheme(current === "dark" ? "light" : "dark");
  }, [initialTheme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme,
      toggleTheme,
    }),
    [theme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** 获取当前主题与切换方法（在未包裹 Provider 的单测中优雅回退亮色）。 */
export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

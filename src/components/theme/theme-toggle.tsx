"use client";

import { Moon, Sun } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { useTheme } from "@/components/theme/theme-provider";
import { Button } from "@/components/ui/button";

/** 轻量级暗黑 / 亮色模式切换按钮。 */
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const { locale } = useLocale();

  const isDark = theme === "dark";
  const label =
    locale === "zh"
      ? isDark
        ? "切换为浅色模式"
        : "切换为深色模式"
      : isDark
        ? "Switch to light mode"
        : "Switch to dark mode";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
    >
      {isDark ? (
        <Sun className="size-4" aria-hidden="true" />
      ) : (
        <Moon className="size-4" aria-hidden="true" />
      )}
    </Button>
  );
}

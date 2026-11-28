"use client";

import { Languages } from "lucide-react";

import { useLocale } from "@/components/i18n/locale-provider";
import { Button } from "@/components/ui/button";

/** 轻量级 EN / 中文 切换按钮，支持无障碍朗读标签与一键即时切换。 */
export function LocaleToggle() {
  const { messages, toggleLocale } = useLocale();

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={toggleLocale}
      aria-label={messages.common.switchLanguageLabel}
      title={messages.common.switchLanguageLabel}
    >
      <Languages className="size-3.5" aria-hidden="true" />
      <span>{messages.common.switchButtonText}</span>
    </Button>
  );
}

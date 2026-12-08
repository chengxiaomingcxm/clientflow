"use client";

import Link from "next/link";

import { useLocale } from "@/components/i18n/locale-provider";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * 受保护应用区域错误边界（Phase 6）。
 * 捕获未预期的渲染异常，向用户展示安全提示与重试按钮，绝不暴露堆栈或内部信息。
 */
export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { messages } = useLocale();

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>{messages.errors.title}</h1>
        </CardTitle>
        <CardDescription>{messages.errors.description}</CardDescription>
      </CardHeader>

      <CardContent className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={reset}>
          {messages.errors.tryAgain}
        </Button>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "outline" }))}>
          {messages.errors.backToDashboard}
        </Link>
      </CardContent>
    </Card>
  );
}

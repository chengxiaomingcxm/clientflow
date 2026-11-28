"use client";

import Link from "next/link";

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
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>Something went wrong</h1>
        </CardTitle>
        <CardDescription>
          An unexpected error interrupted this page. Your saved data is safe.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={reset}>
          Try again
        </Button>
        <Link href="/dashboard" className={cn(buttonVariants({ variant: "outline" }))}>
          Back to dashboard
        </Link>
      </CardContent>
    </Card>
  );
}

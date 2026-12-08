"use client";

import Link from "next/link";

import { useLocale } from "@/components/i18n/locale-provider";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** 任务 404 页面。 */
export default function TaskNotFound() {
  const { messages } = useLocale();

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>{messages.tasks.notFoundTitle}</h1>
        </CardTitle>
        <CardDescription>{messages.tasks.notFoundDesc}</CardDescription>
      </CardHeader>

      <CardContent>
        <Link href="/tasks" className={cn(buttonVariants())}>
          {messages.tasks.backToTasks}
        </Link>
      </CardContent>
    </Card>
  );
}

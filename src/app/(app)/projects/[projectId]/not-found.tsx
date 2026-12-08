"use client";

import Link from "next/link";

import { useLocale } from "@/components/i18n/locale-provider";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** 项目 404 页面（不存在、跨租户与非法 UUID 均落入此处）。 */
export default function ProjectNotFound() {
  const { messages } = useLocale();

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>{messages.projects.notFoundTitle}</h1>
        </CardTitle>
        <CardDescription>{messages.projects.notFoundDesc}</CardDescription>
      </CardHeader>

      <CardContent>
        <Link href="/projects" className={cn(buttonVariants())}>
          {messages.projects.backToProjects}
        </Link>
      </CardContent>
    </Card>
  );
}

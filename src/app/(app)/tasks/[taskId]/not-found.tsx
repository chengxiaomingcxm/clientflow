import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** 任务 404 页面。 */
export default function TaskNotFound() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>Task not found</h1>
        </CardTitle>
        <CardDescription>That task does not exist or is not part of your account.</CardDescription>
      </CardHeader>

      <CardContent>
        <Link href="/tasks" className={cn(buttonVariants())}>
          Back to tasks
        </Link>
      </CardContent>
    </Card>
  );
}

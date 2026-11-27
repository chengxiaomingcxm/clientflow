import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** 项目 404 页面（不存在、跨租户与非法 UUID 均落入此处）。 */
export default function ProjectNotFound() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h1>Project not found</h1>
        </CardTitle>
        <CardDescription>
          That project does not exist or is not part of your account.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <Link href="/projects" className={cn(buttonVariants())}>
          Back to projects
        </Link>
      </CardContent>
    </Card>
  );
}

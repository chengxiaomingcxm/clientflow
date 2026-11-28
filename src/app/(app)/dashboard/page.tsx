import type { Metadata } from "next";
import Link from "next/link";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Dashboard | ClientFlow",
};

/**
 * Minimal authenticated landing page.
 *
 * It intentionally shows no metrics: revenue, client/project/task counts, recent
 * projects and upcoming deadlines belong to Phase 5. Its only purpose here is to
 * prove that the protected shell works and to give sign-in somewhere to land.
 */
export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">You are signed in. This is the landing page.</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Phase 4 &mdash; tasks &amp; progress</h2>
          </CardTitle>
          <CardDescription>
            Client, project and task management with progress tracking are available; dashboard
            metrics come next.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <p className="text-muted-foreground">
            <Link href="/clients" className="underline underline-offset-4">
              Manage your clients
            </Link>
            ,{" "}
            <Link href="/projects" className="underline underline-offset-4">
              track your projects
            </Link>{" "}
            or{" "}
            <Link href="/tasks" className="underline underline-offset-4">
              update your tasks
            </Link>
            . Dashboard metrics and revenue calculations arrive in Phase 5. Until then this page
            deliberately stays empty.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

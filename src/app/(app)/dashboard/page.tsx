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
            <h2>Phase 3 &mdash; projects</h2>
          </CardTitle>
          <CardDescription>
            Client and project management are available; tasks and dashboard metrics come next.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <p className="text-muted-foreground">
            <Link href="/clients" className="underline underline-offset-4">
              Manage your clients
            </Link>{" "}
            or{" "}
            <Link href="/projects" className="underline underline-offset-4">
              track your projects
            </Link>
            . Task management and progress tracking arrive in Phase 4, and dashboard metrics in
            Phase 5. Until then this page deliberately stays empty.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

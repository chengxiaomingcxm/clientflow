import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * 公开首页（ClientFlow V1.0）。
 * 保持未登录可访问，提供登录、注册以及零门槛交互式 Demo 入口。
 */
const featureHighlights = [
  "Client directory with contact details, notes and linked project history",
  "Project management with status tracking, budgets, timelines and foreign-key safety",
  "Task management with priorities, quick status toggles and automatic project progress",
  "Dashboard analytics for completed revenue, pipeline value and upcoming deadlines",
  "Row Level Security with owner-only policies on every table and server-verified sessions",
];

export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="w-full max-w-2xl space-y-8">
        <header className="space-y-3">
          <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
            ClientFlow V1.0
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">ClientFlow</h1>
          <p className="text-base leading-7 text-muted-foreground">
            A lightweight CRM and project management platform for freelancers and small agencies:
            manage clients, projects, tasks and revenue in one secure workspace.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/login" className={buttonVariants()}>
              Sign in
            </Link>
            <Link href="/register" className={buttonVariants({ variant: "outline" })}>
              Create account
            </Link>
            <Link href="/demo" className={buttonVariants({ variant: "ghost" })}>
              Try live demo
            </Link>
          </div>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Everything you need from client to dashboard</h2>
            </CardTitle>
            <CardDescription>
              User &rarr; Client &rarr; Project &rarr; Task &rarr; Dashboard, isolated per account
              in PostgreSQL.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <ul className="space-y-2">
              {featureHighlights.map((item) => (
                <li key={item} className="flex gap-2">
                  <span aria-hidden="true" className="text-muted-foreground">
                    &bull;
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

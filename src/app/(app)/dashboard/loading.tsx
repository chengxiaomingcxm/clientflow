import { getServerLocale } from "@/lib/i18n/server";

/** 仪表盘加载骨架屏（Phase 5）。 */
export default async function DashboardLoading() {
  const { messages } = await getServerLocale();

  return (
    <div aria-busy="true" aria-label={messages.dashboard.loadingLabel} className="space-y-8">
      <div className="space-y-2">
        <div className="h-9 w-40 animate-pulse rounded-md bg-muted" />
        <div className="h-5 w-80 max-w-full animate-pulse rounded-md bg-muted" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-xl bg-muted" />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}

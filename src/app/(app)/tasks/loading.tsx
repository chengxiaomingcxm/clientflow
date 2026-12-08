import { ListPageSkeleton } from "@/components/layout/list-page-skeleton";
import { getServerLocale } from "@/lib/i18n/server";

export default async function TasksLoading() {
  const { messages } = await getServerLocale();
  return <ListPageSkeleton label={messages.tasks.loadingLabel} />;
}

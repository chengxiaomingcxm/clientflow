import { ListPageSkeleton } from "@/components/layout/list-page-skeleton";
import { getServerLocale } from "@/lib/i18n/server";

export default async function ProjectsLoading() {
  const { messages } = await getServerLocale();
  return <ListPageSkeleton label={messages.projects.loadingLabel} />;
}

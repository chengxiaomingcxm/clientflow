import { ListPageSkeleton } from "@/components/layout/list-page-skeleton";
import { getServerLocale } from "@/lib/i18n/server";

export default async function TeamLoading() {
  const { messages } = await getServerLocale();
  return <ListPageSkeleton label={messages.team.loadingLabel} />;
}

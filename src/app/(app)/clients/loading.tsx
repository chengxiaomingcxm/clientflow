import { ListPageSkeleton } from "@/components/layout/list-page-skeleton";
import { getServerLocale } from "@/lib/i18n/server";

export default async function ClientsLoading() {
  const { messages } = await getServerLocale();
  return <ListPageSkeleton label={messages.clients.loadingLabel} />;
}

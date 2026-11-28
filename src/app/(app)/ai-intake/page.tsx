import { AiIntakeWorkspaceClient } from "@/components/ai/ai-intake-workspace-client";
import { requireAuthenticatedUser } from "@/lib/auth/user";
import { listClients } from "@/lib/clients/queries";

/**
 * 受保护区 AI 需求立项页面（`/ai-intake`）。
 * 仅限已验证服务端 Session 的租户访问，加载当前租户名下的客户列表供关联选择。
 */
export default async function AiIntakePage() {
  const auth = await requireAuthenticatedUser("ai_intake");
  const clientsResult = auth.ok ? await listClients(auth.user.id) : null;

  const existingClients =
    clientsResult && clientsResult.ok
      ? clientsResult.clients.map((client) => ({
          id: client.id,
          name: client.name,
          company: client.company,
        }))
      : [];

  return <AiIntakeWorkspaceClient existingClients={existingClients} />;
}

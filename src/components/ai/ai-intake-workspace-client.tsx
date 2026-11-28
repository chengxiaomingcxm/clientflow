"use client";

import { AiIntakeWorkbench, type ExistingClientOption } from "@/components/ai/ai-intake-workbench";
import { analyzeClientBriefAction, commitAiIntakeAction } from "@/lib/ai/actions";
import type { AiByokOverride, AiIntakeCommitInput } from "@/lib/validation/ai-intake";

/** 连接受保护页与服务端 Server Actions 的轻量客户端桥接组件。 */
export function AiIntakeWorkspaceClient({
  existingClients,
}: {
  existingClients: readonly ExistingClientOption[];
}) {
  async function handleAnalyze(brief: string, byok: AiByokOverride | null) {
    return analyzeClientBriefAction(brief, byok);
  }

  async function handleCommit(payload: AiIntakeCommitInput) {
    return commitAiIntakeAction(payload);
  }

  return (
    <AiIntakeWorkbench
      mode="workspace"
      existingClients={existingClients}
      onAnalyze={handleAnalyze}
      onCommit={handleCommit}
    />
  );
}

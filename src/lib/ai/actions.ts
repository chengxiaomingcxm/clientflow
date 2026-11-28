"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAuthenticatedUser } from "@/lib/auth/user";
import { createClient, getClientById } from "@/lib/clients/queries";
import { createProject } from "@/lib/projects/queries";
import { createTask } from "@/lib/tasks/queries";
import {
  aiByokOverrideSchema,
  aiIntakeCommitSchema,
  type AiByokOverride,
  type AiIntakeCommitInput,
  type AiIntakeMeta,
  type AiIntakeProposal,
} from "@/lib/validation/ai-intake";

import { analyzeClientBrief } from "./intake-service";

/**
 * 受保护区 AI 需求立项 Server Actions。
 *
 * 所有操作都必须先经 `requireAuthenticatedUser()` 验证服务端 Session，
 * 再使用 Zod 校验所有字段，最终通过现有的租户隔离 DAL（叠加 PostgreSQL RLS）落库。
 */

export type AnalyzeBriefActionResult =
  | {
      ok: true;
      proposal: AiIntakeProposal;
      meta: AiIntakeMeta;
    }
  | {
      ok: false;
      message: string;
    };

export type CommitAiIntakeActionResult = {
  ok: false;
  message: string;
};

/** 鉴权后解析客户需求文本（可选接受用户当次请求自带的 BYOK 密钥），返回结构化立项方案。 */
export async function analyzeClientBriefAction(
  brief: string,
  byok?: AiByokOverride | null,
): Promise<AnalyzeBriefActionResult> {
  const auth = await requireAuthenticatedUser("ai_intake");
  if (!auth.ok) {
    return {
      ok: false,
      message: auth.failure.message,
    };
  }

  let validatedByok: AiByokOverride | null = null;
  if (byok && byok.apiKey.trim().length > 0) {
    const parsedByok = aiByokOverrideSchema.safeParse(byok);
    if (!parsedByok.success) {
      return {
        ok: false,
        message:
          parsedByok.error.issues[0]?.message ??
          "Enter a valid API key, public HTTPS base URL, and model.",
      };
    }
    validatedByok = parsedByok.data;
  }

  const result = await analyzeClientBrief(
    { brief },
    { allowSandboxFallback: true, byokOverride: validatedByok },
  );
  if (!result.ok) {
    return {
      ok: false,
      message: result.message,
    };
  }

  return {
    ok: true,
    proposal: result.proposal,
    meta: result.meta,
  };
}

/**
 * 将人工复核确认后的立项方案写入当前登录租户的数据库：
 * 1) 关联已有客户（二次校验归属）或创建新客户；
 * 2) 创建关联项目；
 * 3) 批量创建交付任务；
 * 4) 刷新缓存并跳转至新项目详情页。
 */
export async function commitAiIntakeAction(
  payload: AiIntakeCommitInput,
): Promise<CommitAiIntakeActionResult> {
  const auth = await requireAuthenticatedUser("ai_intake_commit");
  if (!auth.ok) {
    return {
      ok: false,
      message: auth.failure.message,
    };
  }

  const parsed = aiIntakeCommitSchema.safeParse(payload);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Please review the highlighted fields.";
    return {
      ok: false,
      message: firstIssue,
    };
  }

  const { existingClientId, client: clientInput, project: projectInput, tasks } = parsed.data;

  let resolvedClientId: string;

  if (existingClientId) {
    const existing = await getClientById(auth.user.id, existingClientId);
    if (!existing.ok) {
      return {
        ok: false,
        message: existing.failure.message,
      };
    }
    resolvedClientId = existing.client.id;
  } else {
    const createdClient = await createClient(auth.user.id, clientInput);
    if (!createdClient.ok) {
      return {
        ok: false,
        message: createdClient.failure.message,
      };
    }
    resolvedClientId = createdClient.client.id;
  }

  const createdProject = await createProject(auth.user.id, {
    clientId: resolvedClientId,
    name: projectInput.name,
    description: projectInput.description,
    status: projectInput.status,
    value: projectInput.value,
    startDate: projectInput.startDate,
    dueDate: projectInput.dueDate,
  });

  if (!createdProject.ok) {
    return {
      ok: false,
      message: createdProject.failure.message,
    };
  }

  for (const task of tasks) {
    const createdTask = await createTask(auth.user.id, {
      projectId: createdProject.project.id,
      title: task.title,
      description: task.description,
      status: "todo",
      priority: task.priority,
      dueDate: task.dueDate,
    });

    if (!createdTask.ok) {
      revalidatePath("/dashboard");
      revalidatePath("/clients");
      revalidatePath("/projects");
      revalidatePath("/tasks");

      return {
        ok: false,
        message: `Project "${createdProject.project.name}" was created, but one task could not be saved. Open the project to finish adding tasks.`,
      };
    }
  }

  revalidatePath("/dashboard");
  revalidatePath("/clients");
  revalidatePath("/projects");
  revalidatePath("/tasks");

  redirect(`/projects/${createdProject.project.id}`);
}

import "server-only";

import { createHash } from "node:crypto";

import { isPublicEnvConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { AiIntakeCommitInput } from "@/lib/validation/ai-intake";

/**
 * AI 立项原子落库 DAL。
 *
 * 通过 PostgreSQL RPC `public.commit_ai_intake` 在单个数据库事务内完成：
 *  1) 校验已有客户归属或新建客户；
 *  2) 创建关联项目；
 *  3) 批量创建全部交付任务；
 *  4) 写入 `(user_id, idempotency_key)` 幂等记录。
 *
 * 任一步骤失败都会整体回滚，不留半成品脏数据；重复提交或失败重试使用同一幂等键，
 * 不会产生重复客户、重复项目或重复任务。
 */

export type AtomicCommitResult =
  | {
      ok: true;
      clientId: string;
      projectId: string;
      taskCount: number;
      replayed: boolean;
    }
  | {
      ok: false;
      code: "not_configured" | "not_found" | "validation" | "database_error";
      message: string;
    };

/** 若调用方未显式传入幂等键，基于用户与立项核心内容生成确定性指纹，防止快速重复提交。 */
export function resolveCommitIdempotencyKey(userId: string, input: AiIntakeCommitInput): string {
  const explicit = input.idempotencyKey?.trim();
  if (explicit && explicit.length >= 8) {
    return explicit;
  }

  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        userId,
        existingClientId: input.existingClientId,
        client: {
          name: input.client.name,
          company: input.client.company,
          email: input.client.email,
        },
        project: {
          name: input.project.name,
          value: input.project.value,
          startDate: input.project.startDate,
          dueDate: input.project.dueDate,
        },
        tasks: input.tasks.map((t) => ({
          title: t.title,
          priority: t.priority,
          dueDate: t.dueDate,
        })),
      }),
    )
    .digest("hex");

  return `intake-${digest.slice(0, 40)}`;
}

type CommitRpcRow = {
  client_id: string;
  project_id: string;
  task_count: number;
  replayed: boolean;
};

export async function commitAiIntakeAtomically(
  userId: string,
  input: AiIntakeCommitInput,
): Promise<AtomicCommitResult> {
  if (!isPublicEnvConfigured()) {
    return {
      ok: false,
      code: "not_configured",
      message: "Supabase is not configured for this environment.",
    };
  }

  const idempotencyKey = resolveCommitIdempotencyKey(userId, input);

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("commit_ai_intake", {
      p_idempotency_key: idempotencyKey,
      p_existing_client_id: input.existingClientId,
      p_client: {
        name: input.client.name,
        company: input.client.company,
        email: input.client.email,
        phone: input.client.phone,
        notes: input.client.notes,
      },
      p_project: {
        name: input.project.name,
        description: input.project.description,
        status: input.project.status,
        value: input.project.value,
        startDate: input.project.startDate,
        dueDate: input.project.dueDate,
      },
      p_tasks: input.tasks.map((task) => ({
        title: task.title,
        description: task.description,
        priority: task.priority,
        dueDate: task.dueDate,
      })),
    });

    if (error) {
      if (error.code === "P0002") {
        return {
          ok: false,
          code: "not_found",
          message: "The selected client could not be found. Choose another client and try again.",
        };
      }
      if (error.code === "22023" || error.code === "23514") {
        return {
          ok: false,
          code: "validation",
          message: "Some project or task fields failed validation. Review the draft and retry.",
        };
      }
      console.error("[clientflow:ai-intake-commit] atomic RPC failed", error.code);
      return {
        ok: false,
        code: "database_error",
        message:
          "Could not save the proposal right now. No partial records were created — you can safely retry.",
      };
    }

    const row = (Array.isArray(data) ? data[0] : data) as CommitRpcRow | undefined;
    if (!row?.project_id || !row?.client_id) {
      return {
        ok: false,
        code: "database_error",
        message:
          "Could not confirm the saved proposal. No partial records were created — please retry.",
      };
    }

    return {
      ok: true,
      clientId: row.client_id,
      projectId: row.project_id,
      taskCount: row.task_count,
      replayed: Boolean(row.replayed),
    };
  } catch (error) {
    console.error("[clientflow:ai-intake-commit] unexpected commit error", error);
    return {
      ok: false,
      code: "database_error",
      message:
        "Could not save the proposal right now. No partial records were created — you can safely retry.",
    };
  }
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAuthenticatedUser } from "@/lib/auth/user";
import {
  aiByokOverrideSchema,
  aiIntakeCommitSchema,
  type AiByokOverride,
  type AiIntakeCommitInput,
  type AiIntakeMeta,
  type AiIntakeProposal,
} from "@/lib/validation/ai-intake";

import { commitAiIntakeAtomically } from "./commit";
import { analyzeClientBrief } from "./intake-service";

/**
 * 受保护区 AI 需求立项 Server Actions。
 *
 * 所有操作都必须先经 `requireAuthenticatedUser()` 验证服务端 Session，
 * 再使用 Zod 校验所有字段，最终通过原子数据库事务 RPC（叠加 PostgreSQL RLS 与幂等键）落库。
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
 * 将人工复核确认后的立项方案以单个数据库事务原子写入当前登录租户：
 * 1) 关联已有客户（二次校验归属）或创建新客户；
 * 2) 创建关联项目；
 * 3) 批量创建全部交付任务；
 * 4) 写入幂等记录，防止重复提交或失败重试产生重复数据；
 * 5) 刷新缓存并跳转至新项目详情页。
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

  const committed = await commitAiIntakeAtomically(auth.user.id, parsed.data);
  if (!committed.ok) {
    return {
      ok: false,
      message: committed.message,
    };
  }

  revalidatePath("/dashboard");
  revalidatePath("/clients");
  revalidatePath("/projects");
  revalidatePath("/tasks");

  redirect(`/projects/${committed.projectId}`);
}

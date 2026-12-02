import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getPublicEnvOrNull } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * 服务端专用 Supabase Admin 客户端（使用 `SUPABASE_SERVICE_ROLE_KEY`）。
 *
 * 仅用于经过签名校验的 Stripe Webhook 处理器（同步 `subscriptions`、`billing_invoices`
 * 与 `stripe_webhook_events`），严禁在任何用户直连页面或浏览器端导入。
 */
export function createServiceRoleSupabaseClient(): SupabaseClient<Database> | null {
  const publicEnv = getPublicEnvOrNull();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!publicEnv || !serviceRoleKey) {
    return null;
  }

  return createClient<Database>(publicEnv.NEXT_PUBLIC_SUPABASE_URL, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

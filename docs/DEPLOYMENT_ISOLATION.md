# ClientFlow 双环境隔离部署指南（个人自用 + 客户演示）

本文档说明如何按照**双 Supabase 项目 + 双部署环境**的方案，将**你个人日常使用的正式环境**与**给客户看的演示环境**彻底隔离开来。

---

## 一、架构概览

| 维度 | 个人正式环境（Personal） | 客户演示环境（Demo） |
| :--- | :--- | :--- |
| **Git 分支** | `main` | `demo` |
| **Supabase 项目** | `clientflow-personal`（独立数据库与 Auth） | `clientflow-demo`（独立数据库与 Auth） |
| **部署实例** | 正式站点（如 `my.yourdomain.com`） | 演示站点（如 `demo.yourdomain.com`） |
| **公开注册** | **建议关闭**（防止陌生人注册） | 按需开启（或仅提供 `/demo` + 预设演示账号） |
| **AI 接口 (`AI_API_KEY`)** | 配置你自己的 API Key | 建议**留空**（自动降级为本地沙盒解析器，不消耗额度） |
| **Stripe 计费** | 按需配置真实或测试密钥 | 建议**留空**（自动降级为演示说明） |

---

## 二、准备两个独立的 Supabase 项目

1. 登录 [Supabase Dashboard](https://supabase.com/dashboard)，创建两个项目：
   - `clientflow-personal`（自用正式库）
   - `clientflow-demo`（客户演示库）
2. 将当前仓库 `supabase/migrations/` 下的所有迁移同步到两个库中。如果你安装了 Supabase CLI，可在本地执行：

   ```bash
   # 1. 推送表结构与 RLS 策略到个人正式库
   npx supabase link --project-ref <你的personal项目ref>
   npx supabase db push

   # 2. 推送表结构与 RLS 策略到客户演示库
   npx supabase link --project-ref <你的demo项目ref>
   npx supabase db push
   ```

   > 如果你不使用 Supabase CLI，也可以在两个项目的 **SQL Editor** 中，按文件名时间戳顺序依次执行 `supabase/migrations/` 下的 4 个 `.sql` 文件：
   > 1. `20260921000000_init_clientflow_schema.sql`
   > 2. `20260922000000_add_handle_new_user_trigger.sql`
   > 3. `20261202000000_add_billing_and_team_rbac.sql`
   > 4. `20261204000000_add_ai_intake_atomic_commit.sql`

3. **加固个人正式库（强烈建议）**：
   - 进入 `clientflow-personal` 的 **Authentication -> Providers -> Email**，先注册/创建好你自己的账号。
   - 然后关闭 **Allow new users to sign up**（或 **Enable Sign Up**）开关，确保外人即使知道你的正式站点域名也无法注册新账号。
   - 在 **Authentication -> URL Configuration** 中，将 `Site URL` 和 `Redirect URLs` 分别配置为各自环境的真实域名。

---

## 三、部署两套独立站点（以 Vercel 为例）

在 GitHub 仓库中保留两个分支：`main`（自用正式版）和 `demo`（客户演示版）。

### 推荐方式：在 Vercel 创建两个独立的 Project

这样做域名、环境变量、构建日志和配额完全独立，互不干扰：

1. **项目 1：`clientflow-personal`（自用）**
   - 导入同一个 GitHub 仓库，Production Branch 设为 `main`。
   - 绑定你的私人域名（如 `app.yourdomain.com`）。
   - 在 **Settings -> Environment Variables** 中填入 `clientflow-personal` 的环境变量：
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
     - `NEXT_PUBLIC_APP_URL`（设为正式域名）
     - `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL`（按需配置）
     - Stripe 相关密钥（按需配置）

2. **项目 2：`clientflow-demo`（给客户看）**
   - 再次导入同一个 GitHub 仓库，将 Production Branch 设为 `demo`。
   - 绑定演示域名（如 `demo.yourdomain.com`）。
   - 在 **Settings -> Environment Variables** 中填入 `clientflow-demo` 的环境变量：
     - `NEXT_PUBLIC_SUPABASE_URL`（指向演示库）
     - `NEXT_PUBLIC_SUPABASE_ANON_KEY`（指向演示库）
     - `NEXT_PUBLIC_APP_URL`（设为演示域名）
     - **不要配置 `AI_API_KEY` 与 `STRIPE_SECRET_KEY`**（除非你明确希望客户在演示环境消耗真实额度）。

---

## 四、日常开发与代码同步流程

- **本地 `.env.local` 建议永远只连接 `clientflow-demo`**（或本地 Supabase），避免开发调试时误操作或污染你自己的正式数据。
- 日常改代码时在 `demo` 分支开发、部署并给客户预览；确认稳定且不影响自用功能后，再合并到 `main` 分支更新你的正式环境：

  ```bash
  # 在 demo 分支验证通过后，同步到 main
  git checkout main
  git merge demo
  git push origin main
  ```

- 如果客户只需要免登录体验交互流程，直接发 `https://demo.yourdomain.com/demo`；如果客户需要登录后体验持久化数据，可让他们在 `demo` 站点登录专门的演示账号，完全不会影响你的个人库。

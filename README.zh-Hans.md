# ClientFlow

> 面向自由职业者与小型工作室的 **AI 驱动多租户 CRM 与项目管理 SaaS** —— 将非结构化客户需求一键转化为
> **客户档案 → 项目报价 → 交付任务 → 实时营收看板**。

<p align="center">
  <a href="https://clientflow.chengxiaoming.dev/demo"><strong>🚀 在线免登录体验 Demo + AI 需求立项</strong></a>
  &nbsp;·&nbsp;
  <a href="README.md"><strong>English</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/ARCHITECTURE.md"><strong>架构与安全说明</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="ClientFlow 仪表盘：30 秒体验引导、6 个月营收与管线趋势图表、项目组合状态分布、彩色进度条与近期截止提醒" width="100%" />
</p>

## 🎬 60 秒产品功能演示

> 完整演示端到端闭环：**原始中文客户需求 → AI 4 阶段拆解复核 → 商业报价单（SOW / PDF）预览导出 → 项目侧滑抽屉与 Kanban 看板联动 → 四级 RBAC 只读锁死 → Stripe 订阅计费与暗黑模式**。

https://github.com/user-attachments/assets/f8ab0f57-078f-4b15-92ae-1a0524245f68

## 解决什么业务问题？

独立开发者、自由职业者与小型设计/咨询工作室，经常要花大量时间把客户发来的微信长文、邮件或会议纪要手工整理进表格、拆成任务清单、编写正式报价单再核算在途金额。ClientFlow 将 **AI 需求立项与商业报价生成** 与 **生产级多租户 CRM** 融为一体：

- **✨ AI 需求立项与可编辑报价单导出（`/ai-intake` & `/demo`）** —— 直接粘贴任意中英文客户邮件、微信需求或会议纪要，4 阶段 AI 流水线自动提取客户信息、项目报价与排期、带优先级的交付任务清单、范围假设及商业风险提示；审核页并排展示**原始需求原文**与**导出前待确认项**，并标注来源（`来自客户需求` / `AI 建议` / `待确认`）。支持自定义**付款比例（`40/30/30`、`50/50`、`30/40/30` 或自由编辑）**、**报价有效期**与**交付范围边界**，内置一键**报价单样例预览**与 **PDF 打印 / Markdown 复制下载**；确认入库时通过单事务 PostgreSQL RPC + 幂等键原子写入，支持安全重试。
- **实时营收与可视化分析看板（Dashboard）** —— 一屏掌握已确认营收（Completed Revenue）、动态滚动近 6 个月营收与管线趋势柱状图（真实 `/dashboard` 按数据库时间戳以整数分精度聚合，`/demo` 显式标注演示基线）、项目组合状态分布条、项目彩色进度条与逾期/临期提醒。
- **统一客户档案（Clients）** —— 支持按姓名/公司/邮箱实时检索，自动汇总每位客户的关联项目数与合同总额，并在数据库层防止误删仍有关联项目的客户。
- **项目进度与侧滑详情抽屉（Projects）** —— 支持关键词搜索与状态筛选；点击任意项目即可打开右侧详情抽屉，直接查看预算排期、修改项目状态并勾选下属交付任务实时联动进度条。
- **任务协同与双视图切换（Tasks · 列表 + Kanban 看板）** —— 支持关键词与优先级筛选，一键切换**列表视图**与三列 **Kanban 看板视图**（待办 / 进行中 / 已完成），状态流转实时联动仪表盘指标。
- **🛡️ 团队与角色权限管理（`/team` & `/demo`）** —— 支持邀请团队成员与四级 RBAC 角色（`Owner` / `Admin` / `Member` / `Viewer`），内置可视化权限矩阵，前后端双层鉴权并在 `/demo` 支持实时切换角色验证拦截效果。
- **💳 Stripe 订阅计费与配额闭环（`/billing` & `/demo`）** —— 内置 Stripe Checkout、Customer Portal、带签名校验与幂等账本的 `/api/stripe/webhook`、多档套餐配额（`Free` / `Pro` / `Agency`）及同步发票记录。
- **现代 SaaS 交互体验（暗黑模式 · `Cmd/Ctrl + K` 命令面板 · 中英切换 · 30 秒体验引导）** —— 内置深浅色主题切换、全局快捷搜索命令面板、中英文即时切换，以及 `/demo` 内的 30 秒交互式体验清单。

## AI 需求立项工作台（Human-in-the-Loop）

<p align="center">
  <img src="docs/screenshots/ai-intake.png" alt="ClientFlow AI 需求立项复核界面：展示范围假设、商业风险提示、可编辑客户与项目信息以及带优先级和截止日期的交付任务" width="100%" />
</p>

按**生产级 AI 应用工程标准**构建，绝非简单的聊天套壳：

- **OpenAI 兼容 Structured Outputs**：优先使用严格 `json_schema` 结构化输出，遇到仅支持 `json_object` 的第三方模型端点（如 DeepSeek、OpenRouter、Gemini 兼容接口或本地 Ollama）自动降级重试一次。
- **Prompt Injection 防护与 Zod 二次校验**：将不可信客户文本隔离在 `<client_brief>` 数据边界中；模型输出在落库前必须经过与 PostgreSQL 约束完全对齐的 Zod Schema 严格清洗与二次校验，彻底剥离 `user_id` 等越权字段。
- **可观测性、防刷限流与优雅降级**：透明展示运行模式、模型名、响应耗时与 Token 用量；服务端强制 `AbortController` 超时保护、安全错误脱敏（绝不泄露 API Key）以及公开 Demo 接口滑动窗口限流。未配置 `AI_API_KEY` 时自动回退至确定性本地沙盒解析器，保证 `/demo` 零门槛可用。
- **支持客户自带密钥（BYOK）与 SSRF 防护**：访客无需部署代码，可在界面直接折叠展开 **Configure API key**，选用 OpenAI / DeepSeek / OpenRouter / Gemini 或自定义公网 HTTPS 模型地址实时测试。密钥仅驻留当前浏览器标签页内存（不写 `localStorage`、不写 Cookie、不入库、刷新即销毁），服务端透传不记日志，并拦截所有私有/环回/云元数据内网地址以防 SSRF。

### 客户如何设置与使用 AI 需求立项（三种模式）

| 使用模式                              | 适用场景                                     | 操作步骤                                                                                                                                                                                                                                                                    |
| ------------------------------------- | -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. 免费沙盒体验（默认）**           | 零成本在线预览，不消耗任何 API 额度          | 打开 [`/demo`](https://clientflow.chengxiaoming.dev/demo) → 点击 **AI Intake** → 选择内置样例或粘贴客户需求 → 点击 **Generate Structured Plan** 即可体验完整拆解与看板联动。                                                                                                |
| **2. 在线使用自己的 API Key（BYOK）** | 客户想在线实测真实大模型效果（无需自己部署） | 在 `/demo` 或 `/ai-intake` 页面点击 **Configure API key** → 下拉选择服务商预设（`OpenAI`、`DeepSeek`、`OpenRouter`、`Google Gemini` 或自定义 HTTPS）→ 粘贴自己的 API Key → 点击 **Generate with Your API Key**。密钥仅保留在当前页面内存，刷新或点击 `Clear key` 即刻清除。 |
| **3. 私有化部署配置全局密钥**         | 客户购买/自建部署后供团队长期使用            | 在本地 `.env.local` 或 Vercel 后台 **Project Settings → Environment Variables**（在 Vercel 顶部按 `F` 搜索 _Environment Variables_ 即可直达，注意不是 `Environments` 菜单）中配置 `AI_API_KEY`、`AI_BASE_URL`、`AI_MODEL`（**切勿加 `NEXT_PUBLIC_` 前缀**）。               |

## Stripe 订阅计费与 RBAC 团队权限闭环

<p align="center">
  <img src="docs/screenshots/billing-plans.png" alt="ClientFlow 订阅与账单页：展示已激活的 Stripe Pro 套餐、实时用量配额进度条、三档价格对比与 Stripe 客户门户入口" width="100%" />
</p>

开箱即用的商业化 SaaS 收款与权限控制体系：

- **Stripe Checkout 与 Customer Portal**：通过 `/api/stripe/checkout` 发起 `Free` / `Pro`（\$19/月）/ `Agency`（\$49/月）订阅升级，并通过 `/api/stripe/portal` 跳转 Stripe 官方客户门户自助换卡、取消订阅与下载发票。
- **签名校验、幂等与乱序重试 Webhook**：`/api/stripe/webhook` 使用原始请求体执行 `stripe-signature` 强验签，严格检查每一次数据库写入结果后再写入 `public.stripe_webhook_events` 幂等账本；遇数据库瞬时故障或乱序事件（如 `invoice.paid` 早于 `checkout.session.completed` 到达）返回 `500`/`503` 且不标记已处理，交由 Stripe 安全重试。
- **防篡改配额隔离**：`subscriptions` 与 `billing_invoices` 在 PostgreSQL RLS 层对普通登录用户严格**只读（仅 `SELECT`）**，杜绝客户端越权自升级；套餐席位与资源上限在服务端强制校验。
- **四级 RBAC 权限矩阵（`/team` & `/demo`）**：内置 `Owner` / `Admin` / `Member` / `Viewer` 权限体系与可视化对照表；在 [`/demo`](https://clientflow.chengxiaoming.dev/demo) 顶部可直接切换体验角色与套餐，零门槛验证只读拦截与配额升级引导。

## 核心界面预览

| 商业级 SaaS 首页与交互预览                 | 任务 Kanban 看板与优先级筛选            |
| ------------------------------------------ | --------------------------------------- |
| ![SaaS 首页](docs/screenshots/landing.png) | ![任务看板](docs/screenshots/tasks.png) |

| 项目筛选与可视化进度条                     | 客户搜索与关联金额统计                    |
| ------------------------------------------ | ----------------------------------------- |
| ![项目列表](docs/screenshots/projects.png) | ![客户目录](docs/screenshots/clients.png) |

<p align="center">
  <img src="docs/screenshots/mobile-dashboard.png" alt="移动端响应式仪表盘" width="260" />
</p>

## 工程交付标准（为什么这不是一个静态玩具 Demo？）

- **数据库级多租户隔离**：`profiles`、`clients`、`projects`、`tasks` 四张核心表全部启用 PostgreSQL 行级安全策略（RLS）及复合租户外键约束；即便由 AI 工作流代用户写入数据，也严格受当前租户 Session 与数据库 RLS 双重约束。
- **服务端优先的安全边界**：所有受保护页面和 AI Server Actions 均通过服务端 `getUser()` 校验会话，默认 fail-closed；内置防开放重定向、防账号枚举与环境变量防密钥泄露校验。
- **全链路自动化测试与 CI**：包含 45 个单元测试与组件测试文件（338 个用例全绿，覆盖 CRM、鉴权、RBAC 权限、Stripe Webhook 验签/幂等/乱序重试、AI 原子立项事务与幂等重放、草稿待确认识别、可编辑报价单 SOW 导出、动态 6 个月营收聚合、AI Structured Output、BYOK/SSRF 防护、限流、暗黑主题与双语切换）、真实 PostgreSQL 17 RLS 权限隔离集成测试、Playwright 端到端测试，以及 4 任务并行的 GitHub Actions 流水线。

```mermaid
flowchart LR
    Brief["非结构化客户需求 / 邮件"] --> AI["AI 立项引擎 (server-only)<br/>Structured Outputs + Zod 校验"]
    AI --> Review["人机协同复核工作台<br/>编辑客户 · 项目 · 任务 · 风险"]
    Review --> Actions["Server Actions<br/>服务端会话鉴权"]
    Actions --> DB["PostgreSQL (Supabase)<br/>RLS 行级安全 + 复合外键"]
```

更详细的路由表、AI 安全边界、数据库迁移与测试架构见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 技术栈

| 模块          | 选型                                                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------------------------------------- |
| 全栈框架      | Next.js 16 (App Router)、React 19、TypeScript                                                                          |
| AI 工程能力   | OpenAI 兼容 Structured Outputs（`json_schema` + `json_object` 自动回退）、BYOK + SSRF 防护、Zod 强校验、限流与沙盒降级 |
| 样式与组件    | Tailwind CSS v4、shadcn/ui、Lucide Icons、深浅主题切换、`Cmd+K` 命令面板、EN/中文双语切换                              |
| 数据库与鉴权  | PostgreSQL (Supabase)、`@supabase/ssr`、Row Level Security (RLS)                                                       |
| 自动化测试    | Vitest（45 个测试套件 / 338 个单元测试）、PostgreSQL 17 RLS 集成测试、Playwright E2E                                   |
| 工程质量与 CI | ESLint (Flat Config)、Prettier、TypeScript 严格类型检查、GitHub Actions                                                |

## 项目目录结构

```text
clientflow/
├── src/
│   ├── app/                  # App Router 页面与接口（(app) 工作台、/demo、/auth、/api/ai、/api/stripe）
│   ├── components/           # 营收趋势图表、AI 立项工作台、Kanban 看板、RBAC、订阅计费与主题切换
│   ├── lib/                  # Supabase 客户端、Zod 校验、动态营收聚合、AI/BYOK/SSRF、SOW 导出、Stripe
│   └── types/                # 数据库与业务领域共享 TypeScript 类型
├── supabase/migrations/      # PostgreSQL 表结构、RLS 策略、AI 原子立项 RPC 与 Stripe 幂等账本
├── tests/
│   ├── unit/                 # 45 个 Vitest 单元与组件测试套件（338 个通过用例）
│   ├── db/                   # 真实 PostgreSQL 17 RLS 与触发器集成测试
│   └── e2e/                  # Playwright 端到端验收用例
└── docs/                     # 架构与安全边界说明、界面演示截图
```

## 快速启动

### 1. 本地运行

```bash
git clone https://github.com/chengxiaomingcxm/clientflow.git
cd clientflow
npm install
cp .env.example .env.local
npm run dev
```

启动后访问 [http://localhost:3000/demo](http://localhost:3000/demo) 即可免配置直接体验完整 CRM 与 **AI 需求立项**；在 `.env.local` 中配置 `AI_API_KEY` 即可无缝切换至真实大模型解析，配置 Supabase 即可启用完整多租户注册登录与数据持久化。

### 2. 环境变量

| 变量名                          | 用途范围         | 说明                                                                               |
| ------------------------------- | ---------------- | ---------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | 应用运行         | Supabase 项目地址                                                                  |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 应用运行         | 公开 anon/publishable key（受 RLS 约束，代码会自动拦截误填的密钥）                 |
| `NEXT_PUBLIC_APP_URL`           | 应用运行（可选） | 公网访问域名，用于 Stripe Checkout 与 Customer Portal 回调地址                     |
| `AI_API_KEY`                    | 仅服务端（可选） | 任意 OpenAI 兼容模型密钥（支持 OpenAI、DeepSeek、OpenRouter、Gemini 等）           |
| `AI_BASE_URL`                   | 仅服务端（可选） | 自定义模型接口地址（默认 `https://api.openai.com/v1`）                             |
| `AI_MODEL`                      | 仅服务端（可选） | 模型名称（默认 `gpt-4o-mini`）                                                     |
| `STRIPE_SECRET_KEY`             | 仅服务端（可选） | Stripe 服务端密钥（`sk_test_...` 或生产密钥），用于发起订阅与客户门户              |
| `STRIPE_WEBHOOK_SECRET`         | 仅服务端（可选） | Stripe Webhook 验签密钥（`whsec_...`），用于 `/api/stripe/webhook`                 |
| `STRIPE_PRICE_PRO_MONTHLY`      | 仅服务端（可选） | Pro 月付套餐对应的 Stripe Price ID                                                 |
| `STRIPE_PRICE_AGENCY_MONTHLY`   | 仅服务端（可选） | Agency 月付套餐对应的 Stripe Price ID                                              |
| `SUPABASE_SERVICE_ROLE_KEY`     | 仅服务端（可选） | 仅由 `/api/stripe/webhook` 在服务端使用，将已验签的订阅与发票事件同步至 PostgreSQL |
| `TEST_DATABASE_URL`             | 数据库测试       | 仅用于运行 RLS 集成测试的本地/临时 PostgreSQL 15+ 数据库                           |

### 3. 一键部署（Vercel + Supabase）

1. 将 `supabase/migrations/` 下的 SQL 迁移推送至生产 Supabase 项目（`npx supabase db push`）。
2. 在 Vercel 导入仓库，配置 `NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_ANON_KEY`，按需配置 `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL`。
3. 在 Supabase 后台 **Authentication → URL Configuration** 中设置 **Site URL**，并将 `https://<你的域名>/auth/confirm` 加入 **Redirect URLs**。

### 4. 本地验证命令

```bash
npm run verify      # 代码规范 + 格式校验 + 类型检查 + 单元测试 + 生产构建
npm run test:db     # PostgreSQL 迁移与 RLS 多租户隔离测试
npm run test:e2e:ci # 生产构建 + Playwright 端到端测试
```

## 适用与二次定制场景

ClientFlow 可直接作为生产级底座，用于快速定制交付：

- 咨询工作室、设计机构、软件外包团队的 AI 线索立项与项目交付管理系统
- 需要将大模型结构化提取安全落地到多租户数据库（RLS）的轻量 SaaS MVP
- 面向企业的“非结构化文档/需求提取 → 人工复核确认 → 自动入库”AI 业务工作台

---

## 定制开发与联系

承接企业 AI 工作流、SaaS MVP 及内部管理系统定制开发：

- **邮箱**：[contact@chengxiaoming.dev](mailto:contact@chengxiaoming.dev)
- **网站**：[www.chengxiaoming.dev](https://www.chengxiaoming.dev)

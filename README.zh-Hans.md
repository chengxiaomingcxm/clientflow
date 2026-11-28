# ClientFlow

> 面向自由职业者与小型工作室的多租户 CRM 与项目管理 SaaS —— 在同一套安全工作台中打通
> **客户管理 → 项目交付 → 任务进度 → 营收看板**。

<p align="center">
  <a href="https://clientflow-nine-xi.vercel.app/demo"><strong>🚀 在线免登录体验 Demo</strong></a>
  &nbsp;·&nbsp;
  <a href="README.md"><strong>English</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/ARCHITECTURE.md"><strong>架构与安全说明</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="ClientFlow 仪表盘：已确认营收、在途项目金额、项目实时进度与即将到期任务" width="100%" />
</p>

## 解决什么业务问题？

独立开发者、自由职业者与小型设计/咨询工作室，经常把客户联系方式散落在聊天记录和表格里、项目进度靠手工维护、回款与在途金额要临时翻账单。ClientFlow 将完整的交付闭环收敛到一个轻量、清晰的多租户系统中：

- **统一客户档案（Clients）** —— 集中维护联系人、公司、备注与历史关联项目；数据库层防止误删仍有关联项目的客户。
- **项目与预算管理（Projects）** —— 跟踪项目状态、合同金额与交付排期，进度百分比由下属任务完成情况自动计算。
- **任务协同与状态切换（Tasks）** —— 按优先级和截止日期拆分交付项，一键标记完成即可实时刷新项目进度与仪表盘指标。
- **实时营收与交付看板（Dashboard）** —— 一屏掌握已确认营收（Completed Revenue）、在途管线金额（Pipeline）、活跃项目与逾期/临期提醒。
- **零门槛交互式演示（`/demo`）** —— 无需注册账号，打开浏览器即可在隔离内存沙盒中体验完整流程与指标实时联动。

## 核心界面预览

| 项目与预算进度                             | 任务列表与一键状态切换                  |
| ------------------------------------------ | --------------------------------------- |
| ![项目列表](docs/screenshots/projects.png) | ![任务列表](docs/screenshots/tasks.png) |

| 客户目录                                  | 移动端响应式适配                                                                                         |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| ![客户目录](docs/screenshots/clients.png) | <p align="center"><img src="docs/screenshots/mobile-dashboard.png" alt="移动端仪表盘" width="240" /></p> |

## 工程交付标准（为什么这不是一个静态玩具 Demo？）

ClientFlow V1.0 按**生产级商业 SaaS 标准**构建，重点解决外包/定制交付中最容易踩坑的数据安全与回归稳定性问题：

- **数据库级多租户隔离**：`profiles`、`clients`、`projects`、`tasks` 四张核心表全部启用 PostgreSQL 行级安全策略（RLS）及复合租户外键约束，从底层杜绝越权访问与跨账号数据串联。
- **服务端优先的安全边界**：所有受保护页面通过服务端 `getUser()` 校验会话，默认 fail-closed；前后端共享 Zod 校验规则；内置防开放重定向、防账号枚举与前端环境变量防密钥泄露校验。
- **全链路自动化测试与 CI**：包含 30+ 单元与组件测试套件（Vitest）、基于真实 PostgreSQL 17 容器的 RLS 权限隔离集成测试、Playwright 端到端测试，以及 4 任务并行的 GitHub Actions 流水线。
- **现代全栈架构与完整交互状态**：基于 Next.js 16 (App Router)、React 19、TypeScript、Server Actions、Tailwind CSS v4 与 shadcn/ui 构建，完整覆盖骨架屏加载、错误边界与移动端响应式适配。

```mermaid
flowchart LR
    UI["Next.js 16 App Router<br/>服务端 / 客户端组件"] --> Actions["Server Actions<br/>前后端共享 Zod 校验"]
    Actions --> DAL["租户隔离数据访问层<br/>服务端会话鉴权"]
    DAL --> DB["PostgreSQL (Supabase)<br/>RLS 行级安全 + 复合外键"]
```

更详细的路由表、安全模型、数据库迁移与测试架构见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 技术栈

| 模块          | 选型                                                                    |
| ------------- | ----------------------------------------------------------------------- |
| 全栈框架      | Next.js 16 (App Router)、React 19、TypeScript                           |
| 样式与组件    | Tailwind CSS v4、shadcn/ui、Lucide Icons                                |
| 数据库与鉴权  | PostgreSQL (Supabase)、`@supabase/ssr`、Row Level Security (RLS)        |
| 数据校验      | Zod（表单与 Server Actions 共用）                                       |
| 自动化测试    | Vitest、React Testing Library、PostgreSQL RLS 集成测试、Playwright E2E  |
| 工程质量与 CI | ESLint (Flat Config)、Prettier、TypeScript 严格类型检查、GitHub Actions |

## 快速启动

### 1. 本地运行

```bash
git clone https://github.com/chengxiaomingcxm/clientflow.git
cd clientflow
npm install
cp .env.example .env.local
npm run dev
```

启动后访问 [http://localhost:3000/demo](http://localhost:3000/demo) 即可免配置直接体验完整交互 Demo；在 `.env.local` 中填入 Supabase 配置即可开启完整的多租户注册、登录与数据持久化。

### 2. 环境变量

| 变量名                          | 用途范围   | 说明                                                               |
| ------------------------------- | ---------- | ------------------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`      | 应用运行   | Supabase 项目地址                                                  |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 应用运行   | 公开 anon/publishable key（受 RLS 约束，代码会自动拦截误填的密钥） |
| `TEST_DATABASE_URL`             | 数据库测试 | 仅用于运行 RLS 集成测试的本地/临时 PostgreSQL 15+ 数据库           |

### 3. 一键部署（Vercel + Supabase）

1. 将 `supabase/migrations/` 下的 SQL 迁移推送至生产 Supabase 项目（`npx supabase db push`）。
2. 在 Vercel 导入仓库，配置 `NEXT_PUBLIC_SUPABASE_URL` 与 `NEXT_PUBLIC_SUPABASE_ANON_KEY`。
3. 在 Supabase 后台 **Authentication → URL Configuration** 中设置 **Site URL**，并将 `https://<你的域名>/auth/confirm` 加入 **Redirect URLs**。

### 4. 本地验证命令

```bash
npm run verify      # 代码规范 + 格式校验 + 类型检查 + 单元测试 + 生产构建
npm run test:db     # PostgreSQL 迁移与 RLS 多租户隔离测试
npm run test:e2e:ci # 生产构建 + Playwright 端到端测试
```

## 适用与二次定制场景

这套架构可直接作为高质量底座，用于快速交付：

- 咨询工作室、设计机构、独立团队的内部客户与项目交付管理系统
- 需要严格多租户数据隔离的轻量 SaaS MVP 快速验证与上线
- 在此基础上扩展支付订阅、OAuth 登录、多角色权限（RBAC）或 AI 业务工作流自动化

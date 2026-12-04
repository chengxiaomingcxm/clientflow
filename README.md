# ClientFlow

> An **AI-assisted, multi-tenant CRM and project management SaaS** for freelancers and small
> agencies — turn unstructured client briefs into **Clients → Projects → Tasks → Live Progress →
> Revenue Dashboard** in one secure workspace.

<p align="center">
  <a href="https://clientflow.chengxiaoming.dev/demo"><strong>🚀 Try Interactive Demo + AI Intake (No Sign-Up)</strong></a>
  &nbsp;·&nbsp;
  <a href="README.zh-Hans.md"><strong>简体中文</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/ARCHITECTURE.md"><strong>Architecture &amp; Security</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="ClientFlow Dashboard showing 30-second guided tour, revenue and pipeline velocity chart, portfolio breakdown, live project progress bars, and upcoming deadlines" width="100%" />
</p>

## 🎬 60-Second Product Demo

> Watch the full end-to-end flow: **Raw client brief → 4-stage AI extraction → Editable SOW & PDF proposal → Live project drawer & Kanban → 4-role RBAC enforcement → Stripe billing & Dark mode**.

https://github.com/user-attachments/assets/8175cc0b-bc5e-41e1-b4cc-19f4939271ab

## What Problem Does ClientFlow Solve?

Freelancers and boutique agencies waste hours copying client emails into spreadsheets, breaking
down vague requests into tasks, drafting SOW proposals by hand, and reconciling pipeline revenue.
ClientFlow combines **AI-powered project intake & SOW generation** with a production-grade
multi-tenant CRM:

- **✨ AI Brief-to-Project Intake & Editable Proposal Export (`/ai-intake` & `/demo`)** — Paste any
  unstructured client email, RFP, or meeting note (English or Chinese). ClientFlow runs a 4-stage
  structured extraction pipeline to produce a client profile, budget & timeline, prioritized tasks,
  scope assumptions, and commercial risks — reviewable side-by-side against the **original client
  brief** with **source tags (`From Brief` / `AI Suggested` / `To Confirm`)** and an open-items
  checklist. Customize **payment split ratios (`40/30/30`, `50/50`, `30/40/30`, or custom %)**,
  **quote validity date**, and **delivery scope boundaries**, preview a built-in **sample SOW
  proposal** upfront, or export via **PDF print preview / Markdown copy & download**. Confirmed
  drafts commit **atomically in one PostgreSQL transaction** with idempotency keys for safe retries.
- **Real-Time Revenue Dashboard & Visual Analytics** — Track confirmed revenue, rolling 6-month
  revenue & pipeline velocity (aggregated from real database timestamps in `/dashboard` with
  integer-cent precision, plus an explicitly labeled demo baseline in `/demo`), portfolio status
  breakdown, visual project progress bars, and overdue/upcoming deadlines at a glance.
- **Centralized Client Directory** — Search clients by name, company, or email, inspect linked
  project counts and contract totals, and prevent accidental deletion of active clients at the DB
  layer.
- **Projects with Live Progress & Detail Drawer** — Filter projects by status or keyword, inspect
  animated progress bars, and click any project to open a slide-over detail drawer to update status
  and toggle deliverables inline.
- **Actionable Task Tracking (List + Kanban Board)** — Search and filter by priority, switch
  between **List view** and a 3-column **Kanban board** (`To do` / `In progress` / `Done`), and
  watch project progress and dashboard metrics recalculate live.
- **🛡️ Team & Roles (RBAC) (`/team` & `/demo`)** — Invite teammates, assign granular roles
  (`Owner`, `Admin`, `Member`, `Viewer`), inspect the live permissions matrix, and enforce
  read-only/owner guards on both UI and Server Actions.
- **💳 Stripe Subscriptions & Billing (`/billing` & `/demo`)** — Full Stripe Checkout, Customer
  Portal, signed Webhook (`/api/stripe/webhook` with PostgreSQL idempotency ledger), plan usage
  quotas (`Free`, `Pro`, `Agency`), and synced invoice history.
- **Polished SaaS UX (Dark Mode · `Cmd/Ctrl + K` · Bilingual EN/ZH · Guided Tour)** — Instant
  light/dark theme toggle, global quick command palette, one-click EN/简体中文 language switch, and
  a 30-second interactive guided tour in `/demo`.

## AI Brief-to-Project Intake (Human-in-the-Loop)

<p align="center">
  <img src="docs/screenshots/ai-intake.png" alt="ClientFlow AI Brief-to-Project Intake proposal review with scope assumptions, commercial risks, editable client/project fields, and deliverable tasks" width="100%" />
</p>

Built as a **production AI workflow**, not a raw chat box:

- **OpenAI-Compatible Structured Outputs** — Sends strict `json_schema` constraints (with
  automatic `json_object` fallback for third-party providers such as DeepSeek, OpenRouter,
  Gemini OpenAI-compatible endpoints, or local Ollama).
- **Prompt Injection Defense & Zod Re-Validation** — Isolates untrusted briefs inside explicit
  `<client_brief>` data boundaries and re-validates every AI output against the same Zod schemas
  used by PostgreSQL writes, stripping unauthorized fields like `user_id`.
- **Observability, Guardrails & Graceful Degradation** — Tracks model name, latency, and token
  usage; enforces `AbortController` timeouts, safe error mapping (zero API-key leakage), and
  sliding-window rate limiting on the public `/api/ai/demo-intake` endpoint. When `AI_API_KEY`
  is unset, it transparently runs a deterministic local sandbox parser so `/demo` works out of
  the box.
- **Bring Your Own Key (BYOK) with SSRF Protection** — Visitors and self-hosted users can test
  live LLMs directly in the UI using their own OpenAI, DeepSeek, OpenRouter, Gemini, or custom
  HTTPS key. Keys stay strictly in browser tab memory (never saved to `localStorage`, cookies,
  or the database), are never logged on the server, and custom base URLs are checked against
  private/loopback/metadata IP ranges to prevent SSRF.

### How to Configure & Use AI Intake (3 Modes)

| Mode                             | Best For                                               | Setup Steps                                                                                                                                                                                                                                                           |
| -------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Free Sandbox (Default)**    | Instant public demo without spending tokens            | Open [`/demo`](https://clientflow.chengxiaoming.dev/demo) → **AI Intake** → click a sample brief (or paste your own) → **Generate Structured Plan**. No API key needed.                                                                                               |
| **2. Bring Your Own Key (BYOK)** | Testing live LLMs on the hosted demo with your own key | On `/demo` or `/ai-intake`, click **Configure API key** → choose a preset (`OpenAI`, `DeepSeek`, `OpenRouter`, `Google Gemini`, or custom HTTPS) → paste your API key → click **Generate with Your API Key**. Your key stays in tab memory only and clears on reload. |
| **3. Self-Hosted Global Key**    | Agencies deploying their own private instance          | Set `AI_API_KEY` (plus optional `AI_BASE_URL` and `AI_MODEL`) in `.env.local` or in Vercel under **Project Settings → Environment Variables** (press `F` in Vercel to jump directly to _Environment Variables_; never prefix with `NEXT_PUBLIC_`).                    |

## Stripe Subscriptions & RBAC (SaaS Monetization)

<p align="center">
  <img src="docs/screenshots/billing-plans.png" alt="ClientFlow Billing and Plans page showing active Stripe Pro subscription, live usage quotas, plan cards, and Stripe Customer Portal integration" width="100%" />
</p>

Production-ready monetization and team access control out of the box:

- **Stripe Checkout & Customer Portal** — Authenticated owners upgrade across `Free`, `Pro` (\$19/mo), and `Agency` (\$49/mo) tiers via `/api/stripe/checkout` and self-manage payment methods, cancellations, and receipts via `/api/stripe/portal`.
- **Signed, Idempotent & Retry-Safe Webhooks** — `/api/stripe/webhook` verifies `stripe-signature` on the raw payload, checks every Supabase write error before recording processed `event_id`s in `public.stripe_webhook_events`, and returns retryable `500`/`503` responses on transient database failures or out-of-order events (`invoice.paid` / subscription updates arriving before `checkout.session.completed`).
- **Tamper-Proof Entitlements** — `subscriptions` and `billing_invoices` are strictly **read-only (`SELECT`)** for `authenticated` users under PostgreSQL RLS, so clients can never self-upgrade; plan limits are enforced server-side.
- **Granular RBAC (`/team` & `/demo`)** — Four workspace roles (`Owner`, `Admin`, `Member`, `Viewer`) with a visual permissions matrix. In [`/demo`](https://clientflow.chengxiaoming.dev/demo), visitors can switch roles and plans live from the top bar to verify read-only locks and quota enforcement immediately.

## Interface Preview

| SaaS Landing Page & Interactive Preview       | Tasks Kanban Board & Priority Filters     |
| --------------------------------------------- | ----------------------------------------- |
| ![Landing page](docs/screenshots/landing.png) | ![Tasks view](docs/screenshots/tasks.png) |

| Projects with Filters & Progress Bars           | Client Directory & Contract Totals            |
| ----------------------------------------------- | --------------------------------------------- |
| ![Projects view](docs/screenshots/projects.png) | ![Clients view](docs/screenshots/clients.png) |

<p align="center">
  <img src="docs/screenshots/mobile-dashboard.png" alt="Responsive Mobile Dashboard view" width="260" />
</p>

## Engineering & Delivery Highlights

- **Database-Enforced Multi-Tenant Isolation** — Every table (`profiles`, `clients`, `projects`,
  `tasks`) is protected by PostgreSQL Row Level Security (RLS) and composite tenant foreign keys,
  preventing cross-account data leaks even when AI workflows write records on a user's behalf.
- **Server-First Security Boundary** — Protected routes and AI Server Actions verify sessions
  server-side via `getUser()` with fail-closed redirects, shared Zod input validation,
  open-redirect protection, no account enumeration, and secret-key leak prevention.
- **Full-Stack Automated Verification** — Backed by 45 Vitest unit/component test suites (338
  passing tests covering CRM, auth, RBAC, Stripe webhook verification, idempotency & out-of-order
  retries, atomic AI intake commit & replay safety, draft review source detection, editable SOW
  proposal export, rolling 6-month revenue analytics, AI structured outputs, BYOK/SSRF guardrails,
  rate limiting, dark mode & bilingual UI), real PostgreSQL 17 RLS integration tests, Playwright
  E2E tests, and a 4-job GitHub Actions CI pipeline.

```mermaid
flowchart LR
    Brief["Client Brief / Email"] --> AI["AI Intake Engine (server-only)<br/>Structured Outputs + Zod Guard"]
    AI --> Review["Human-in-the-Loop Workbench<br/>Edit Client · Project · Tasks · Risks"]
    Review --> Actions["Server Actions<br/>Server-Verified Session"]
    Actions --> DB["PostgreSQL (Supabase)<br/>RLS + Composite Tenant FKs"]
```

For full database schema, AI security guardrails, route maps, and test architecture, see
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tech Stack

| Layer           | Technology                                                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Framework       | Next.js 16 (App Router), React 19, TypeScript                                                                                                          |
| AI Engineering  | OpenAI-compatible Structured Outputs (`json_schema` + `json_object` fallback), BYOK + SSRF guardrails, Zod validation, rate limiting, sandbox fallback |
| Styling & UI    | Tailwind CSS v4, shadcn/ui, Lucide Icons, Light/Dark Theme, `Cmd+K` Palette, Bilingual EN/ZH UI                                                        |
| Database & Auth | PostgreSQL (Supabase), `@supabase/ssr`, Row Level Security                                                                                             |
| Testing         | Vitest (338 unit tests across 45 suites), PostgreSQL 17 RLS suite, Playwright E2E                                                                      |
| Quality & CI    | ESLint (flat config), Prettier, TypeScript strict check, GitHub Actions                                                                                |

## Project Structure

```text
clientflow/
├── src/
│   ├── app/                  # App Router pages ((app) workspace, /demo, /auth, /api/ai, /api/stripe)
│   ├── components/           # Dashboard analytics charts, AI intake workbench, Kanban, RBAC, billing, theme
│   ├── lib/                  # Supabase clients, Zod schemas, dashboard analytics, AI/BYOK/SSRF, SOW export, Stripe
│   └── types/                # Shared database & domain TypeScript definitions
├── supabase/migrations/      # PostgreSQL tables, RLS policies, atomic AI commit RPC & Stripe idempotency ledger
├── tests/
│   ├── unit/                 # 45 Vitest unit & component suites (338 passing tests)
│   ├── db/                   # Real PostgreSQL 17 RLS & trigger integration suites
│   └── e2e/                  # Playwright end-to-end verification specs
└── docs/                     # Architecture, security boundaries & demo screenshots
```

## Quick Start

### 1. Run Locally

```bash
git clone https://github.com/chengxiaomingcxm/clientflow.git
cd clientflow
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000/demo](http://localhost:3000/demo) to explore the interactive CRM and
**AI Intake** immediately (zero configuration required). Add `AI_API_KEY` to `.env.local` to
switch from the sandbox parser to live LLM structured outputs, and configure Supabase to enable
multi-tenant authentication and persistence.

### 2. Environment Variables

| Variable                        | Scope                  | Purpose                                                                                      |
| ------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | App                    | Supabase project URL                                                                         |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | App                    | Public publishable/anon key (scoped by RLS; secret keys rejected)                            |
| `NEXT_PUBLIC_APP_URL`           | App (Optional)         | Public origin used for Stripe Checkout & Customer Portal return URLs                         |
| `AI_API_KEY`                    | Server-only (Optional) | API key for any OpenAI-compatible provider (OpenAI, DeepSeek, OpenRouter, Gemini, etc.)      |
| `AI_BASE_URL`                   | Server-only (Optional) | Custom provider base URL (defaults to `https://api.openai.com/v1`)                           |
| `AI_MODEL`                      | Server-only (Optional) | Model name (defaults to `gpt-4o-mini`)                                                       |
| `STRIPE_SECRET_KEY`             | Server-only (Optional) | Stripe secret key (`sk_test_...` or live) for Checkout & Customer Portal                     |
| `STRIPE_WEBHOOK_SECRET`         | Server-only (Optional) | Stripe webhook signing secret (`whsec_...`) for `/api/stripe/webhook`                        |
| `STRIPE_PRICE_PRO_MONTHLY`      | Server-only (Optional) | Stripe recurring Price ID for the Pro monthly plan                                           |
| `STRIPE_PRICE_AGENCY_MONTHLY`   | Server-only (Optional) | Stripe recurring Price ID for the Agency monthly plan                                        |
| `SUPABASE_SERVICE_ROLE_KEY`     | Server-only (Optional) | Used strictly by `/api/stripe/webhook` to sync verified Stripe subscription & invoice events |
| `TEST_DATABASE_URL`             | DB Tests               | Throwaway PostgreSQL 15+ database for RLS integration tests                                  |

### 3. Deploy to Vercel + Supabase

1. Push SQL migrations from `supabase/migrations/` to your Supabase project (`npx supabase db push`).
2. Import this repository in Vercel and set `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and optionally `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL`.
3. In Supabase → **Authentication → URL Configuration**, set **Site URL** to your deployed domain
   and add `https://<your-domain>/auth/confirm` to **Redirect URLs**.

### 4. Verification Commands

```bash
npm run verify      # lint + format:check + typecheck + unit tests + production build
npm run test:db     # PostgreSQL migration & RLS tenant isolation suite
npm run test:e2e:ci # production build + Playwright E2E suite
```

## Ideal Use Cases & Customization

ClientFlow serves as a production-ready foundation that can be rapidly adapted for:

- AI-assisted CRMs, intake portals, and scoping workbenches for agencies & consulting studios
- Multi-tenant SaaS MVPs combining LLM structured workflows with strict PostgreSQL RLS isolation
- Custom business automation pipelines (brief/document extraction → human approval → database sync)

---

## Contact / Custom Development

Available for freelance & custom development (AI workflows, SaaS MVPs, and internal business tools).

- **Email**: [contact@chengxiaoming.dev](mailto:contact@chengxiaoming.dev)
- **Website**: [www.chengxiaoming.dev](https://www.chengxiaoming.dev)

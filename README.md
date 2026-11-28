# ClientFlow

> A multi-tenant CRM and project management SaaS for freelancers and small agencies — manage
> **Clients → Projects → Tasks → Live Progress → Revenue Dashboard** in one secure workspace.

<p align="center">
  <a href="https://clientflow-nine-xi.vercel.app/demo"><strong>🚀 Try Interactive Demo (No Sign-Up)</strong></a>
  &nbsp;·&nbsp;
  <a href="README.zh-Hans.md"><strong>简体中文</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/ARCHITECTURE.md"><strong>Architecture & Security</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="ClientFlow Dashboard showing completed revenue, pipeline value, live project progress, and upcoming deadlines" width="100%" />
</p>

## What Problem Does ClientFlow Solve?

Freelancers and boutique agencies often juggle client contacts in spreadsheets, tasks in notes,
and revenue figures in separate invoices. ClientFlow brings the full delivery workflow into a
single, cleanly scoped workspace:

- **Centralized Client Directory** — Keep contact details, notes, and linked project history in
  one place, with relational safeguards that prevent accidental deletion of active clients.
- **Projects with Live Progress** — Track project status, budgets, and timelines while progress
  percentages recalculate automatically from task completion.
- **Actionable Task Tracking** — Organize deliverables by priority and due date, with quick
  status toggles that immediately update project progress and dashboard metrics.
- **Real-Time Revenue Dashboard** — See completed revenue, active pipeline value, open workload,
  and overdue/upcoming deadlines at a glance.
- **Zero-Friction Interactive Demo (`/demo`)** — Explore sample clients, projects, tasks, and
  live KPI recalculation directly in the browser without creating an account.

## Interface Preview

| Projects & Budgets                              | Tasks & Live Status Toggles               |
| ----------------------------------------------- | ----------------------------------------- |
| ![Projects view](docs/screenshots/projects.png) | ![Tasks view](docs/screenshots/tasks.png) |

| Client Directory                              | Responsive Mobile View                                                                                            |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| ![Clients view](docs/screenshots/clients.png) | <p align="center"><img src="docs/screenshots/mobile-dashboard.png" alt="Mobile Dashboard view" width="240" /></p> |

## Engineering & Delivery Highlights

ClientFlow V1.0 is built to **production engineering standards**, not as a static UI mockup:

- **Database-Enforced Multi-Tenant Isolation** — Every table (`profiles`, `clients`, `projects`,
  `tasks`) is protected by PostgreSQL Row Level Security (RLS) and composite tenant foreign keys,
  preventing cross-account data leaks at the database layer.
- **Server-First Security Boundary** — Protected routes are verified server-side via `getUser()`
  with fail-closed redirects, shared Zod input validation, open-redirect protection, no account
  enumeration, and secret-key leak prevention.
- **Full-Stack Automated Verification** — Backed by 30+ Vitest unit/component test suites,
  real PostgreSQL 17 RLS integration tests, Playwright E2E tests, and a 4-job GitHub Actions CI
  pipeline.
- **Clean Architecture & Responsive UX** — Built with Next.js 16 App Router, React 19,
  TypeScript, Server Actions, Tailwind CSS v4, and shadcn/ui with loading skeletons, error
  boundaries, and mobile-friendly layouts.

```mermaid
flowchart LR
    UI["Next.js 16 App Router<br/>Server & Client Components"] --> Actions["Server Actions<br/>Shared Zod Schemas"]
    Actions --> DAL["Owner-Scoped DAL<br/>Server-Verified Session"]
    DAL --> DB["PostgreSQL (Supabase)<br/>RLS + Composite Tenant FKs"]
```

For full database schema, RLS rules, route maps, and test architecture, see
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tech Stack

| Layer           | Technology                                                              |
| --------------- | ----------------------------------------------------------------------- |
| Framework       | Next.js 16 (App Router), React 19, TypeScript                           |
| Styling & UI    | Tailwind CSS v4, shadcn/ui, Lucide Icons                                |
| Database & Auth | PostgreSQL (Supabase), `@supabase/ssr`, Row Level Security              |
| Validation      | Zod (shared across forms & Server Actions)                              |
| Testing         | Vitest, React Testing Library, PostgreSQL RLS suite, Playwright E2E     |
| Quality & CI    | ESLint (flat config), Prettier, TypeScript strict check, GitHub Actions |

## Quick Start

### 1. Run Locally

```bash
git clone https://github.com/chengxiaomingcxm/clientflow.git
cd clientflow
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000/demo](http://localhost:3000/demo) to explore the interactive demo
immediately (no database setup required), or configure Supabase in `.env.local` to enable full
multi-tenant authentication and persistence.

### 2. Environment Variables

| Variable                        | Scope    | Purpose                                                           |
| ------------------------------- | -------- | ----------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | App      | Supabase project URL                                              |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | App      | Public publishable/anon key (scoped by RLS; secret keys rejected) |
| `TEST_DATABASE_URL`             | DB Tests | Throwaway PostgreSQL 15+ database for RLS integration tests       |

### 3. Deploy to Vercel + Supabase

1. Push SQL migrations from `supabase/migrations/` to your Supabase project (`npx supabase db push`).
2. Import this repository in Vercel and set `NEXT_PUBLIC_SUPABASE_URL` and
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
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

- Custom internal CRMs and project trackers for consulting studios or agencies
- Multi-tenant SaaS MVPs requiring strict per-account PostgreSQL data isolation
- Client portals extended with billing, OAuth, team roles, or AI workflow automation

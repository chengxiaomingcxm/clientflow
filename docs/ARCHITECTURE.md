# ClientFlow V1.5 — Architecture & Security Reference

This document summarizes the engineering architecture, AI Brief-to-Project Intake guardrails,
multi-tenant data isolation model, authentication boundary, and verification strategy of
**ClientFlow V1.5**.

## System Overview

ClientFlow follows a **server-first** Next.js App Router architecture backed by PostgreSQL
(Supabase) with database-enforced Row Level Security (RLS), extended with a server-only AI
structured-output intake pipeline. All tenant reads and writes are scoped to a server-verified
session on both the application layer and the database layer.

```mermaid
flowchart TD
    Browser["Browser (React 19 / Next.js Client Components)"]
    Proxy["src/proxy.ts<br/>Cookie Session Refresh Only"]
    Layout["src/app/(app)/layout.tsx<br/>Server-Side Auth Gate (getUser)"]
    Pages["App Router Server Components<br/>/dashboard · /ai-intake · /clients · /projects · /tasks · /settings"]
    AI["AI Intake Service (server-only)<br/>Structured Outputs + Zod Guard + Rate Limit"]
    Actions["Server Actions + Zod Validation<br/>src/lib/*/actions.ts & validation/*.ts"]
    DAL["Owner-Scoped Data Access Layer<br/>src/lib/*/queries.ts"]
    Demo["/demo Interactive Sandbox + /api/ai/demo-intake<br/>In-Memory State (Zero DB / RLS Bypass)"]
    DB["PostgreSQL (Supabase)<br/>RLS Policies · Composite Tenant FKs · Triggers"]

    Browser --> Proxy --> Layout --> Pages
    Browser --> Actions --> DAL --> DB
    Actions --> AI
    Pages --> DAL
    Browser --> Demo --> AI
```

## AI Brief-to-Project Intake Architecture

The AI intake workflow (`src/lib/ai/*`, `src/lib/validation/ai-intake.ts`,
`src/components/ai/ai-intake-workbench.tsx`) converts raw client emails or meeting notes into
editable CRM records under strict security boundaries:

| Concern | Implementation |
| --- | --- |
| Secret isolation | `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_TIMEOUT_MS` live exclusively in `src/lib/ai/config.ts` (`server-only`) |
| Structured outputs | Requests OpenAI-compatible `response_format: { type: "json_schema", strict: true }` and falls back to `json_object` on HTTP 400 |
| Prompt injection boundary | System prompt treats `<client_brief>...</client_brief>` strictly as untrusted data; output is re-validated via Zod |
| Human-in-the-loop review | Proposals are never auto-committed; users edit client, project, tasks, and risks before explicit approval |
| Tenant-safe persistence | `commitAiIntakeAction` verifies `requireAuthenticatedUser()`, re-validates via `aiIntakeCommitSchema`, and writes via owner-scoped DALs + RLS |
| Public demo cost guard | `/api/ai/demo-intake` enforces sliding-window IP rate limiting (`src/lib/ai/rate-limit.ts`) and never touches PostgreSQL |
| BYOK & SSRF defense | Optional client-supplied keys stay in browser tab memory only (never stored or logged); `isSafePublicHttpsBaseUrl` enforces public HTTPS and blocks localhost, private IPv4/IPv6, and cloud metadata endpoints (`169.254.169.254`) |
| Graceful degradation | When neither BYOK nor `AI_API_KEY` is provided, transparently runs `parseBriefHeuristically` and displays a clear Sandbox badge |

## Project Structure

```text
src/
  app/
    (auth)/                     Public auth routes: /login, /register
    (app)/                      Protected app shell + loading/error boundaries
      dashboard/                Revenue analytics, active projects, upcoming deadlines
      clients/                  /clients, /new, /[clientId], /[clientId]/edit
      projects/                 /projects, /new, /[projectId], /[projectId]/edit
      tasks/                    /tasks, /new, /[taskId], /[taskId]/edit
      settings/                 User profile management
    auth/confirm/               PKCE email confirmation callback (Route Handler)
    demo/                       Zero-signup interactive demo workspace (/demo)
  components/
    auth/                       Login, register, sign-out and safe status notices
    clients/                    Client directory, forms and confirmation dialogs
    projects/                   Project list, forms, status badges and progress bars
    tasks/                      Task list, forms, priority/status badges
    dashboard/                  KPI summary cards, recent projects and deadlines
    demo/                       Client-only interactive demo workspace
    layout/                     Responsive navigation shell and skeletons
    ui/                         shadcn/ui primitives
  lib/
    auth/                       Server-verified identity, actions, redirect sanitizer
    clients/                    Client DAL, Server Actions, safe error mapping
    projects/                   Project DAL, Server Actions, progress calculator
    tasks/                      Task DAL, Server Actions, safe error mapping
    dashboard/                  Pure revenue & pipeline metric calculations + queries
    demo/                       Deterministic sample dataset for /demo
    supabase/                   Browser & server @supabase/ssr clients
    validation/                 Shared Zod schemas (client + server)
    env.ts                      Lazy env validation + secret-key leak protection
  proxy.ts                      Session cookie rotation (Next.js 16 convention)
supabase/migrations/            Ordered SQL migrations (schema, RLS, profile trigger)
tests/
  unit/                         Vitest unit & React Testing Library component suites
  db/                           Real PostgreSQL migration + RLS tenant isolation suites
  e2e/                          Playwright end-to-end verification suites
```

## Route Map

| Route                                | Access    | Purpose                                                                |
| ------------------------------------ | --------- | ---------------------------------------------------------------------- |
| `/`                                  | Public    | Product landing page with sign-in, sign-up and interactive demo links  |
| `/demo`                              | Public    | In-memory interactive sandbox (Dashboard, Clients, Projects, Tasks)    |
| `/login`                             | Public    | Email/password sign-in; authenticated users redirect safely            |
| `/register`                          | Public    | Account creation with server-side validation                           |
| `/auth/confirm`                      | Public    | PKCE email confirmation handler (`303` redirect)                       |
| `/dashboard`                         | Protected | Completed revenue, pipeline value, project progress, upcoming deadlines |
| `/clients` & `/clients/*`            | Protected | Full client CRUD with delete confirmation and uniform 404 semantics    |
| `/projects` & `/projects/*`          | Protected | Full project CRUD linked to owner's clients with live task progress    |
| `/tasks` & `/tasks/*`                | Protected | Full task CRUD with priorities, due dates and quick status toggles     |
| `/settings`                          | Protected | Profile view and display name editing                                  |

## Authentication & Security Model

| Concern               | Implementation                                                                        |
| --------------------- | ------------------------------------------------------------------------------------- |
| Session refresh       | `src/proxy.ts` rotates Supabase cookies only and makes no authorization decisions     |
| Authorization gate    | `src/app/(app)/layout.tsx` enforces a server-verified session on every protected page |
| Identity verification | `src/lib/auth/user.ts` uses `getUser()` (server-verified), never unverified session   |
| Input validation      | Shared Zod schemas in `src/lib/validation/*` strip unexpected fields such as `user_id`|
| Safe error handling   | Fixed error mapping tables prevent upstream DB/Auth messages from leaking to the UI   |
| Redirect safety       | `sanitizeNextPath` blocks open redirects across login/register flows                  |
| Secret key guard      | `src/lib/env.ts` rejects `service_role` / `sb_secret_*` keys in `NEXT_PUBLIC_*` vars  |

Key security properties:

- **Fail closed**: Missing environment configuration, unreachable Auth, or absent sessions all
  redirect to `/login` without rendering protected content.
- **No account enumeration**: Wrong passwords and unknown emails return identical messages;
  failed registrations never disclose whether an email address is already registered.
- **No service-role key in app runtime**: All runtime operations rely strictly on the user's
  authenticated session combined with PostgreSQL Row Level Security.
- **Uniform not-found semantics**: Missing records, malformed IDs, and another tenant's records
  all resolve to a standard `404` page without revealing whether a resource exists elsewhere.

## Multi-Tenant Database Design

Migrations in `supabase/migrations/` are applied in filename order:

1. `20260921000000_init_clientflow_schema.sql` — Core tables (`profiles`, `clients`, `projects`,
   `tasks`), enums (`project_status`, `task_status`, `task_priority`), composite tenant foreign
   keys, indexes, `updated_at` triggers, and RLS policies.
2. `20260922000000_add_handle_new_user_trigger.sql` — `public.handle_new_user()` trigger on
   `auth.users` that atomically creates the user's profile row inside the sign-up transaction
   (`SECURITY DEFINER`, `set search_path = ''`, `EXECUTE` revoked from `PUBLIC`/`anon`/`authenticated`).

### Tenant Integrity Guarantees

| Table / Constraint             | Guarantee                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| `projects(client_id, user_id)` | Composite FK → `clients(id, user_id)`: a project can only reference its own tenant's client |
| `tasks(project_id, user_id)`   | Composite FK → `projects(id, user_id)`: a task can only reference its own tenant's project  |
| `clients` deletion             | Non-cascading (`NO ACTION`): prevents silently deleting clients that still own projects     |
| Account deletion               | `user_id → auth.users(id) on delete cascade` cleans up tenant data cleanly                  |
| Row Level Security             | Enabled on all 4 tables with owner-only `USING` and `WITH CHECK` policies; `anon` denied    |

## Verification & CI Pipeline

Every push to `main` and every pull request runs four independent GitHub Actions jobs
(`.github/workflows/ci.yml`):

1. **quality** — ESLint (flat config), Prettier format check, `next typegen && tsc --noEmit`,
   and production `next build`.
2. **unit-tests** — Vitest + React Testing Library suites covering validation, pure revenue &
   progress calculations, DALs, Server Actions, proxy, and UI components.
3. **database-tests** — Spins up a real PostgreSQL 17 service container, applies all SQL
   migrations, and verifies RLS cross-tenant isolation across `profiles`, `clients`, `projects`,
   and `tasks`.
4. **e2e-tests** — Builds the production app and runs Playwright (Chromium) suites against the
   live server, covering demo interactivity, protected route redirects, validation, and mobile
   responsiveness.

Run the local verification suite with:

```bash
npm run verify      # lint + format:check + typecheck + unit tests + production build
npm run test:db     # PostgreSQL RLS integration tests (requires TEST_DATABASE_URL)
npm run test:e2e:ci # production build + Playwright E2E suite
```

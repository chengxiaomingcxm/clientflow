-- =============================================================================
-- ClientFlow V1.5 - Team RBAC & Stripe Subscriptions / Billing
-- =============================================================================
-- Adds:
--   1. `public.team_members`           - Workspace team roster & RBAC roles
--   2. `public.subscriptions`          - Plan entitlements synced from Stripe
--   3. `public.billing_invoices`       - Invoice history synced from Stripe
--   4. `public.stripe_webhook_events`  - Idempotency ledger for Stripe webhooks
--
-- Security design:
--   * `team_members` is owner-scoped via `user_id = auth.uid()` for CRUD.
--   * `subscriptions` and `billing_invoices` are READ-ONLY for `authenticated`
--     (owner SELECT only); mutations happen strictly server-side via verified
--     Stripe webhooks using `service_role`, so a client can never self-upgrade.
--   * `stripe_webhook_events` has RLS enabled and zero policies/grants for
--     `anon` or `authenticated` (server-only via `service_role`).
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Enumerated domains
-- -----------------------------------------------------------------------------
create type public.team_role as enum (
  'owner',
  'admin',
  'member',
  'viewer'
);

create type public.team_member_status as enum (
  'active',
  'invited'
);

create type public.subscription_plan as enum (
  'free',
  'pro',
  'agency'
);

create type public.subscription_status as enum (
  'active',
  'trialing',
  'past_due',
  'canceled'
);


-- -----------------------------------------------------------------------------
-- team_members
-- -----------------------------------------------------------------------------
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  role public.team_role not null default 'member',
  status public.team_member_status not null default 'invited',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint team_members_user_email_key unique (user_id, email),
  constraint team_members_email_check check (
    char_length(email) between 3 and 320 and position('@' in email) > 1
  ),
  constraint team_members_full_name_check check (
    full_name is null or char_length(btrim(full_name)) between 1 and 120
  )
);

comment on table public.team_members is
  'Workspace team members and their RBAC roles, scoped to workspace owner user_id.';


-- -----------------------------------------------------------------------------
-- subscriptions
-- -----------------------------------------------------------------------------
create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan public.subscription_plan not null default 'free',
  status public.subscription_status not null default 'active',
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.subscriptions is
  'Account subscription state synced from Stripe webhooks. Read-only to authenticated users.';


-- -----------------------------------------------------------------------------
-- billing_invoices
-- -----------------------------------------------------------------------------
create table public.billing_invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  stripe_invoice_id text not null unique,
  amount_paid_cents integer not null default 0,
  currency text not null default 'usd',
  status text not null default 'paid',
  hosted_invoice_url text,
  invoice_pdf text,
  period_start timestamptz,
  period_end timestamptz,
  created_at timestamptz not null default now(),
  constraint billing_invoices_amount_check check (amount_paid_cents >= 0),
  constraint billing_invoices_currency_check check (char_length(currency) = 3)
);

comment on table public.billing_invoices is
  'Invoice records mirrored from Stripe webhooks. Read-only to authenticated users.';


-- -----------------------------------------------------------------------------
-- stripe_webhook_events (idempotency ledger, server-only)
-- -----------------------------------------------------------------------------
create table public.stripe_webhook_events (
  event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now()
);

comment on table public.stripe_webhook_events is
  'Tracks processed Stripe webhook event IDs to guarantee idempotent handling.';


-- -----------------------------------------------------------------------------
-- Indexes & updated_at triggers
-- -----------------------------------------------------------------------------
create index team_members_user_id_created_at_idx
  on public.team_members (user_id, created_at asc);

create index billing_invoices_user_id_created_at_idx
  on public.billing_invoices (user_id, created_at desc);

create trigger team_members_set_updated_at
  before update on public.team_members
  for each row execute function public.set_updated_at();

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- Row Level Security & Privileges
-- -----------------------------------------------------------------------------
alter table public.team_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.billing_invoices enable row level security;
alter table public.stripe_webhook_events enable row level security;

-- team_members: owner manages their workspace roster
create policy "team_members_select_own" on public.team_members
  for select to authenticated
  using (user_id = auth.uid());

create policy "team_members_insert_own" on public.team_members
  for insert to authenticated
  with check (user_id = auth.uid());

create policy "team_members_update_own" on public.team_members
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "team_members_delete_own" on public.team_members
  for delete to authenticated
  using (user_id = auth.uid());

-- subscriptions: owner SELECT only (mutations via service_role webhook only)
create policy "subscriptions_select_own" on public.subscriptions
  for select to authenticated
  using (user_id = auth.uid());

-- billing_invoices: owner SELECT only (mutations via service_role webhook only)
create policy "billing_invoices_select_own" on public.billing_invoices
  for select to authenticated
  using (user_id = auth.uid());

-- Grants
revoke all on table public.team_members from anon;
revoke all on table public.subscriptions from anon;
revoke all on table public.billing_invoices from anon;
revoke all on table public.stripe_webhook_events from anon;
revoke all on table public.stripe_webhook_events from authenticated;

grant select, insert, update, delete on table public.team_members to authenticated;
grant select on table public.subscriptions to authenticated;
grant select on table public.billing_invoices to authenticated;

grant all on table public.team_members to service_role;
grant all on table public.subscriptions to service_role;
grant all on table public.billing_invoices to service_role;
grant all on table public.stripe_webhook_events to service_role;


-- -----------------------------------------------------------------------------
-- Provision default free subscription & owner member on signup + backfill
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user_workspace_defaults()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  normalised_name text;
begin
  normalised_name := nullif(
    left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120),
    ''
  );

  insert into public.subscriptions (user_id, plan, status)
  values (new.id, 'free', 'active')
  on conflict (user_id) do nothing;

  if new.email is not null then
    insert into public.team_members (user_id, email, full_name, role, status)
    values (new.id, lower(new.email), normalised_name, 'owner', 'active')
    on conflict (user_id, email) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_user_workspace_defaults() from public;
revoke all on function public.handle_new_user_workspace_defaults() from anon;
revoke all on function public.handle_new_user_workspace_defaults() from authenticated;

create trigger on_auth_user_created_workspace_defaults
  after insert on auth.users
  for each row execute function public.handle_new_user_workspace_defaults();

-- Backfill existing users idempotently
insert into public.subscriptions (user_id, plan, status)
select id, 'free', 'active'
from auth.users
on conflict (user_id) do nothing;

insert into public.team_members (user_id, email, full_name, role, status)
select id, lower(email), nullif(left(btrim(coalesce(raw_user_meta_data ->> 'full_name', '')), 120), ''), 'owner', 'active'
from auth.users
where email is not null
on conflict (user_id, email) do nothing;

-- =============================================================================
-- ClientFlow: Atomic AI Intake Commit & Idempotency Ledger
-- =============================================================================
-- Guarantees that confirming an AI intake draft either writes the client
-- (or validates the existing tenant-owned client), project, and all tasks
-- within a single PostgreSQL transaction, or rolls back completely.
--
-- Also records `(user_id, idempotency_key)` in `public.ai_intake_commits` so
-- accidental double-submits or safe retries return the originally created
-- project instead of duplicating clients, projects, or tasks.
-- =============================================================================

create table public.ai_intake_commits (
  user_id         uuid        not null references auth.users (id) on delete cascade,
  idempotency_key text        not null check (char_length(btrim(idempotency_key)) between 8 and 128),
  client_id       uuid        not null,
  project_id      uuid        not null,
  task_count      integer     not null check (task_count >= 1),
  created_at      timestamptz not null default timezone('utc', now()),

  primary key (user_id, idempotency_key),

  constraint ai_intake_commits_client_tenant_fkey
    foreign key (client_id, user_id)
    references public.clients (id, user_id)
    on delete cascade,

  constraint ai_intake_commits_project_tenant_fkey
    foreign key (project_id, user_id)
    references public.projects (id, user_id)
    on delete cascade
);

create index ai_intake_commits_user_created_idx
  on public.ai_intake_commits (user_id, created_at desc);

alter table public.ai_intake_commits enable row level security;

revoke all on table public.ai_intake_commits from anon;
grant select, insert on table public.ai_intake_commits to authenticated;
grant all on table public.ai_intake_commits to service_role;

create policy "ai_intake_commits_select_own" on public.ai_intake_commits
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "ai_intake_commits_insert_own" on public.ai_intake_commits
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- Atomic RPC: public.commit_ai_intake
-- -----------------------------------------------------------------------------
-- Runs as SECURITY INVOKER so every table write is still protected by RLS and
-- tenant composite foreign keys, while executing inside a single transaction.
create or replace function public.commit_ai_intake(
  p_idempotency_key    text,
  p_existing_client_id uuid,
  p_client             jsonb,
  p_project            jsonb,
  p_tasks              jsonb
)
returns table (
  client_id  uuid,
  project_id uuid,
  task_count integer,
  replayed   boolean
)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_user_id    uuid := (select auth.uid());
  v_key        text := btrim(coalesce(p_idempotency_key, ''));
  v_existing   public.ai_intake_commits%rowtype;
  v_client_id  uuid;
  v_project_id uuid;
  v_task       jsonb;
  v_task_count integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if char_length(v_key) < 8 or char_length(v_key) > 128 then
    raise exception 'Invalid idempotency key' using errcode = '22023';
  end if;

  if p_tasks is null or jsonb_typeof(p_tasks) <> 'array' or jsonb_array_length(p_tasks) < 1 then
    raise exception 'At least one task is required' using errcode = '22023';
  end if;

  -- Serialize concurrent retries for the same (user_id, idempotency_key)
  perform pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':' || v_key, 0));

  select *
    into v_existing
    from public.ai_intake_commits c
   where c.user_id = v_user_id
     and c.idempotency_key = v_key;

  if found then
    return query
      select v_existing.client_id, v_existing.project_id, v_existing.task_count, true;
    return;
  end if;

  -- 1. Link existing tenant-owned client or create a new client
  if p_existing_client_id is not null then
    select id
      into v_client_id
      from public.clients
     where id = p_existing_client_id
       and user_id = v_user_id;

    if v_client_id is null then
      raise exception 'Selected client was not found' using errcode = 'P0002';
    end if;
  else
    insert into public.clients (
      user_id,
      name,
      company,
      email,
      phone,
      notes
    )
    values (
      v_user_id,
      p_client->>'name',
      nullif(btrim(coalesce(p_client->>'company', '')), ''),
      nullif(btrim(coalesce(p_client->>'email', '')), ''),
      nullif(btrim(coalesce(p_client->>'phone', '')), ''),
      nullif(btrim(coalesce(p_client->>'notes', '')), '')
    )
    returning id into v_client_id;
  end if;

  -- 2. Create project linked to the resolved client
  insert into public.projects (
    user_id,
    client_id,
    name,
    description,
    status,
    value,
    start_date,
    due_date
  )
  values (
    v_user_id,
    v_client_id,
    p_project->>'name',
    nullif(btrim(coalesce(p_project->>'description', '')), ''),
    coalesce(nullif(p_project->>'status', ''), 'planning')::public.project_status,
    coalesce((p_project->>'value')::numeric, 0),
    nullif(btrim(coalesce(p_project->>'startDate', '')), '')::date,
    nullif(btrim(coalesce(p_project->>'dueDate', '')), '')::date
  )
  returning id into v_project_id;

  -- 3. Create all deliverable tasks; any failure rolls back client + project
  for v_task in select * from jsonb_array_elements(p_tasks)
  loop
    insert into public.tasks (
      user_id,
      project_id,
      title,
      description,
      status,
      priority,
      due_date
    )
    values (
      v_user_id,
      v_project_id,
      v_task->>'title',
      nullif(btrim(coalesce(v_task->>'description', '')), ''),
      'todo'::public.task_status,
      coalesce(nullif(v_task->>'priority', ''), 'medium')::public.task_priority,
      nullif(btrim(coalesce(v_task->>'dueDate', '')), '')::date
    );
    v_task_count := v_task_count + 1;
  end loop;

  -- 4. Record idempotency ledger entry in the same transaction
  insert into public.ai_intake_commits (
    user_id,
    idempotency_key,
    client_id,
    project_id,
    task_count
  )
  values (
    v_user_id,
    v_key,
    v_client_id,
    v_project_id,
    v_task_count
  );

  return query
    select v_client_id, v_project_id, v_task_count, false;
end;
$$;

revoke all on function public.commit_ai_intake(text, uuid, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.commit_ai_intake(text, uuid, jsonb, jsonb, jsonb) to authenticated, service_role;

-- LSDita cloud: one row per user with the whole backup (src/utils/backup.ts,
-- photos left out). Paste it all in Supabase › SQL Editor › New query › Run.
-- Safe to run again.

create table if not exists public.user_data (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  -- A backup is a few hundred kB: this only stops something broken
  constraint user_data_size check (pg_column_size(data) < 5000000)
);

-- Versions replaced, so an overwrite by mistake can be undone from the
-- dashboard: at most one every 6 hours per user (see user_data_touch)
create table if not exists public.user_data_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null,
  replaced_at timestamptz not null default now()
);
create index if not exists user_data_history_user on public.user_data_history (user_id, replaced_at desc);

-- updated_at is the server's: the app uses it to tell whether another phone wrote.
-- The app saves 2 seconds after every change (every set logged): copying the
-- old backup each time filled the history with hundreds of kB per set, so it
-- keeps the version before the first change of each 6 hours (v1.49.0,
-- migrations/20261218000000_user_data_history_every_6_hours.sql).
-- The history has no grant for the app: the trigger writes it as the table owner.
create or replace function public.user_data_touch()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if not exists (
    select 1 from public.user_data_history
    where user_id = old.user_id and replaced_at > now() - interval '6 hours'
  ) then
    insert into public.user_data_history (user_id, data, updated_at)
    values (old.user_id, old.data, old.updated_at);
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists user_data_touch on public.user_data;
create trigger user_data_touch
  before update on public.user_data
  for each row execute function public.user_data_touch();

-- Row level security: each user reads and writes only their own row
alter table public.user_data enable row level security;
alter table public.user_data_history enable row level security;

drop policy if exists "own row: read" on public.user_data;
drop policy if exists "own row: insert" on public.user_data;
drop policy if exists "own row: update" on public.user_data;
create policy "own row: read" on public.user_data
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "own row: insert" on public.user_data
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own row: update" on public.user_data
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- No policy on user_data_history: only the dashboard (and the trigger) see it.

-- The Data API reaches only what is granted (the project has "grant API
-- access to new tables automatically" off): signed-in users get their row,
-- through the policies above; nobody gets the history, and anonymous visitors nothing
revoke all on public.user_data, public.user_data_history from anon, authenticated;
grant select, insert, update on public.user_data to authenticated;

-- ---------------------------------------------------------------------------
-- The programs each account may use (v1.45.0). No row for a user: every
-- program, as without an account. Only the coach's programs: the app stays
-- in PT mode. Assigned from the dashboard for now (see SETUP.md).
create table if not exists public.user_programs (
  user_id uuid not null references auth.users (id) on delete cascade,
  program_id text not null,
  primary key (user_id, program_id)
);

alter table public.user_programs enable row level security;

drop policy if exists "own programs: read" on public.user_programs;
create policy "own programs: read" on public.user_programs
  for select to authenticated using ((select auth.uid()) = user_id);

-- Read only for the app: who gets what is decided in the dashboard
revoke all on public.user_programs from anon, authenticated;
grant select on public.user_programs to authenticated;

-- The admin page (v1.46.0): supabase/admin.sql and the Edge Function in
-- supabase/functions/admin-users (see SETUP.md › "The admin page")

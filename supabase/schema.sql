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

-- Every version replaced, so an overwrite by mistake can be undone from the dashboard
create table if not exists public.user_data_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null,
  replaced_at timestamptz not null default now()
);
create index if not exists user_data_history_user on public.user_data_history (user_id, replaced_at desc);

-- updated_at is the server's: the app uses it to tell whether another phone wrote
create or replace function public.user_data_touch()
returns trigger language plpgsql as $$
begin
  insert into public.user_data_history (user_id, data, updated_at)
  values (old.user_id, old.data, old.updated_at);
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
-- The trigger writes it as the table owner:
alter function public.user_data_touch() security definer set search_path = public;

-- The Data API reaches only what is granted (the project has "grant API
-- access to new tables automatically" off): signed-in users get their row,
-- through the policies above; nobody gets the history, and anonymous visitors nothing
revoke all on public.user_data, public.user_data_history from anon, authenticated;
grant select, insert, update on public.user_data to authenticated;

-- The beta's admin page (v1.46.0): who is in, what they use, their programs.
-- Run once in the SQL Editor, after schema.sql. Safe to run again.
-- Only the accounts in `admins` can call these; nobody else sees anything.

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
-- No policy and no grant: the app never reads it, only the functions below
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
-- The admin-users Edge Function checks its caller here, with the server's key
grant select on public.admins to service_role;

-- Whether the signed-in user is an admin (the app shows "Gestisci la beta")
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- Every account with its programs and what it has saved in the cloud
create or replace function public.admin_users()
returns table (
  id uuid,
  email text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  banned_until timestamptz,
  programs text[],
  synced_at timestamptz,
  sessions integer,
  climbs integer,
  last_session text
)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return query
  select
    u.id,
    u.email::text,
    u.created_at,
    u.last_sign_in_at,
    u.banned_until,
    coalesce((select array_agg(p.program_id order by p.program_id) from public.user_programs p where p.user_id = u.id), '{}'),
    d.updated_at,
    case when jsonb_typeof(d.data->'completedWorkouts') = 'array' then jsonb_array_length(d.data->'completedWorkouts') else 0 end,
    case when jsonb_typeof(d.data->'logbook'->'climbs') = 'array' then jsonb_array_length(d.data->'logbook'->'climbs') else 0 end,
    case when jsonb_typeof(d.data->'completedWorkouts') = 'array'
      then (select max(left(w->>'date', 10)) from jsonb_array_elements(d.data->'completedWorkouts') w)
    end
  from auth.users u
  left join public.user_data d on d.user_id = u.id
  order by u.created_at;
end;
$$;

-- Replaces an account's programs (none: every program)
create or replace function public.admin_set_programs(target uuid, programs text[])
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  delete from public.user_programs where user_id = target;
  insert into public.user_programs (user_id, program_id)
  select target, p from unnest(coalesce(programs, '{}')) as p
  on conflict do nothing;
end;
$$;

-- Callable by signed-in users only (each one checks is_admin itself)
revoke all on function public.is_admin() from public, anon;
revoke all on function public.admin_users() from public, anon;
revoke all on function public.admin_set_programs(uuid, text[]) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.admin_users() to authenticated;
grant execute on function public.admin_set_programs(uuid, text[]) to authenticated;

-- You: the first admin (put your own email)
-- insert into public.admins (user_id) select id from auth.users where email = 'you@example.com' on conflict do nothing;

-- v1.49.0: at most one copy of the backup every 6 hours per user in
-- user_data_history. Until now every update copied the whole previous
-- backup there, and the app saves 2 seconds after every change: about one
-- copy (a few hundred kB) per set logged, never deleted.
--
-- Run once in the SQL Editor on a project set up before v1.49.0 (schema.sql
-- already has it). Safe to run again. The app doesn't change: the trigger
-- still stamps updated_at, which is all the sync looks at.

create or replace function public.user_data_touch()
returns trigger
language plpgsql
-- The history has no grant for the app: the trigger writes it as the table
-- owner. Said here, because create or replace resets what it doesn't say.
security definer set search_path = public
as $$
begin
  -- The version before the first change of a training session, or of a
  -- 6-hour stretch: enough to undo an overwrite by mistake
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

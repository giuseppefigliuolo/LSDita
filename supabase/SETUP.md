# Supabase: the beta's account and cloud save

The app works without it: with no `VITE_SUPABASE_URL` in `.env` there is no
login screen and no Impostazioni › Account. With it, signing in is optional
("Salta") and the data is synced as one row per user (`src/cloud/`).

## The project (done once)

1. **New project** on supabase.com, region **Central EU (Frankfurt)**, Free plan.
   Data access: Data API on, "grant API access to new tables automatically" off,
   "enable RLS on new tables automatically" on.
2. **SQL Editor › New query**: paste [`schema.sql`](schema.sql) and Run. It
   creates `user_data` (one row per user, the backup JSON in `data`), the
   history of replaced versions `user_data_history`, the row level security
   policies and the grants. Safe to run again. A project set up before a
   change in `schema.sql` gets it from [`migrations/`](migrations): run the
   files newer than the setup, oldest first.
3. **Authentication › Sign In / Providers**: "Allow new users to sign up" off
   (invite only). Email provider on, **Email OTP Length 6** (the ticket has six
   boxes), expiration 3600.
4. **Authentication › Emails › SMTP Settings**: custom SMTP (the built-in one
   sends a handful of emails an hour). Today: a Gmail account with an app
   password, host `smtp.gmail.com`, port **465**, sender name `LSDita`.
5. **Authentication › Emails › Templates › Magic Link**: the email shows the
   code, `{{ .Token }}`, not a link: a link would open Safari, while the app
   added to the iPhone's Home screen has a storage of its own.
6. **Project Settings › API Keys**: the Project URL and the **publishable**
   key go in `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Both
   are public by design. The secret / service_role key never goes in the repo.

## Inviting someone

**Authentication › Users › Add user › Create new user**: their email, any
password (never used), **Auto Confirm User** ticked. No email is sent: they
open the app, type their email and get the code. An email not added gets
"Questa email non è abilitata alla beta" and can go on without an account.

## Giving someone their programs

Table `user_programs` (in `schema.sql`): one row per program an account may
use. No rows: every program, as without an account. The uploaded "custom"
program is always there. A personal card (`salvatore_ipertrofia`) is the
exception: without a row for it nobody sees it, not even with no rows at all.
Only gym cards (`chiurazzi_ottobre`, `salvatore_ipertrofia`): the
app goes to PT mode and the PT switch disappears; only climbing programs: no
PT mode. The phone applies it at its next check, never during a session.

Program ids: `home`, `travel`, `hypertrophy`, `girl_workout`,
`lead_autumn_2026`, `margherita`, `chiurazzi_ottobre`,
`salvatore_ipertrofia` (personal). In the SQL Editor:

```sql
-- give one
insert into user_programs (user_id, program_id)
select id, 'chiurazzi_ottobre' from auth.users where email = 'someone@example.com';

-- who has what
select u.email, p.program_id from user_programs p join auth.users u on u.id = p.user_id order by 1, 2;

-- take one away (no rows left: every program again)
delete from user_programs
where program_id = 'margherita'
  and user_id = (select id from auth.users where email = 'someone@example.com');
```

## The admin page

Impostazioni › Account › **Gestisci la beta**, for the admin only: every
account with its programs and activity, programs to tick, invites, "Togli
dalla beta". Set up once:

1. **SQL Editor**: run `supabase/admin.sql`, then make yourself the admin:
   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com' on conflict do nothing;
   ```
2. **Edge Functions › Deploy a new function › Via Editor**: name it
   `admin-users`, paste `supabase/functions/admin-users/index.ts`, deploy.
   Leave "Verify JWT" on. It uses the project's own secret key, which
   Supabase hands to the function: nothing to set, nothing to copy.
3. Open the app signed in as yourself: the button shows in Impostazioni ›
   Account (after a relaunch).

"Togli dalla beta" is a ban, not a deletion: the account can't sign in or
save, its data stays, "Riammetti" undoes it. Deleting an account for good
stays in Authentication › Users.

## Undoing an overwrite

An update of a `user_data` row copies the previous version into
`user_data_history` (trigger `user_data_touch`), at most once every 6 hours
per user: the app saves after every set logged, and a copy each time grew the
history by hundreds of kB per set. So the history holds the version before the
first change of each session (or of each 6 hours), not every set. To put one
back, in the SQL Editor:

```sql
-- the versions of one user, newest first
select id, updated_at, replaced_at from user_data_history
where user_id = '<uuid from Authentication › Users>' order by replaced_at desc;

-- put one back (the current one goes to the history in turn)
update user_data set data = (select data from user_data_history where id = <id>)
where user_id = '<uuid>';
```

The phone takes it at its next check (launch, or back in the app after five
minutes), unless it has changes of its own: then it asks which to keep.

The copies made before v1.49.0 (one per update) stay until deleted. To thin
them to the same rule, per user: keep the oldest copy, drop the ones less than
6 hours after the last one kept. It deletes for good:

```sql
select count(*) from user_data_history; -- before

do $$
declare
  r record;
  kept_user uuid;
  kept_at timestamptz;
begin
  for r in select id, user_id, replaced_at from public.user_data_history order by user_id, replaced_at loop
    if r.user_id is distinct from kept_user or r.replaced_at >= kept_at + interval '6 hours' then
      kept_user := r.user_id;
      kept_at := r.replaced_at;
    else
      delete from public.user_data_history where id = r.id;
    end if;
  end loop;
end;
$$;

select count(*) from user_data_history; -- after
```

## Checks

With the publishable key and no session, every table must refuse:

```sh
curl -s "$URL/rest/v1/user_data?select=user_id&limit=1" -H "apikey: $KEY"
# {"code":"42501", … "permission denied for table user_data"}
```

The e2e specs never reach the project: `e2e/fixtures.ts` points the app at
`https://e2e-test.supabase.co` and aborts every request to `*.supabase.co`;
`e2e/cloud-login.spec.ts` mocks that fake project.

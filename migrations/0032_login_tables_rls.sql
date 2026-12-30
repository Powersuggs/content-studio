-- Content Studio: let row level security be ON for the three login tables.
--
-- WHAT WENT WRONG
-- 0011 and 0030 both switch RLS OFF for accounts, invite_codes and
-- email_verification_tokens, because all three are read before a session
-- exists and an account scoped policy would make signing in impossible.
--
-- The reasoning was right and the method was wrong. "RLS off" is not a
-- decision the database records anywhere, it is the absence of one. Supabase's
-- advisor flags all three as CRITICAL, correctly, because anon held SELECT on
-- them and the REST API is public. Anything acting on that warning, a person
-- clicking Fix or a tool doing it for them, switches RLS back on, and with no
-- policy attached the login lookup returns zero rows. Every password in the app
-- stops working at once and the screen says "That email and password didn't
-- work", which sends you hunting for the wrong bug entirely. That is what
-- happened on 2026-12-21.
--
-- WHAT THIS DOES INSTEAD
-- Writes the permission down. These tables hold identity, not per account
-- content, so there is nothing to isolate and the policy says exactly that,
-- scoped to app_user. Then RLS goes on. The advisor is satisfied for the right
-- reason, and switching RLS on becomes a no-op rather than an outage.
--
-- anon and authenticated lose their grants. The app has never used the Supabase
-- REST API: it connects as app_user over DATABASE_URL, and there is no
-- supabase-js client anywhere in the repo. Those two roles held SELECT on the
-- password hashes for no reason at all.
--
-- NOT FIXED HERE
-- An event trigger named ensure_rls, running rls_auto_enable(), exists in the
-- production database and in no migration. It enables RLS on any table created
-- in public, on CREATE TABLE only, so it cannot undo this. But a table added by
-- a later migration arrives with RLS on and no policy, which is the silent
-- empty table failure 0030 was written about. Give every new table its policy
-- in the same migration that creates it.
--
-- Idempotent: running it twice is harmless.

begin;

-- Supabase API roles the app does not use.
revoke all on table public.accounts from anon, authenticated;
revoke all on table public.invite_codes from anon, authenticated;
revoke all on table public.email_verification_tokens from anon, authenticated;

-- Policies before the switch, so there is never a window where login fails.
drop policy if exists app_user_access on public.accounts;
create policy app_user_access on public.accounts
for all to app_user using (true) with check (true);

drop policy if exists app_user_access on public.invite_codes;
create policy app_user_access on public.invite_codes
for all to app_user using (true) with check (true);

drop policy if exists app_user_access on public.email_verification_tokens;
create policy app_user_access on public.email_verification_tokens
for all to app_user using (true) with check (true);

alter table public.accounts enable row level security;
alter table public.invite_codes enable row level security;
alter table public.email_verification_tokens enable row level security;

-- rls_auto_enable() is an event trigger function. The system calls it, so
-- nobody needs EXECUTE on it. Guarded because it exists only on the hosted
-- database, never having come from a migration.
do $guard$
begin
if exists (select 1 from pg_proc where proname = 'rls_auto_enable' and pronamespace = 'public'::regnamespace) then
execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
end if;
end
$guard$;

-- Our own function, which the advisor flags as having a mutable search_path.
alter function public.app_current_account() set search_path = pg_catalog, public;

commit;

-- Removes the Kris Kringle app from the database completely:
-- every group, participant, wishlist, message and encryption key, plus its functions.
-- It touches nothing else in the project. This cannot be undone.
--
-- pgcrypto is left installed: Supabase installs it in every project by default
-- and other apps may use it.

-- Every public.kk_* function, including ones added by later updates.
do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'kk\_%'
  loop
    execute format('drop function %s', f);
  end loop;
end $$;

drop schema if exists kk cascade;

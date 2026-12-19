-- Quick check after installing on a real project. Creates one throwaway group,
-- draws it, checks the results and the access rules, then deletes the group.
-- Leaves no data behind.
do $$
declare
  ev jsonb; eid uuid; adm text; t text; toks text[] := '{}'; me jsonb; codes text[] := '{}'; i int;
begin
  -- The browser role must reach the functions but never the tables.
  if not has_function_privilege('anon', 'public.kk_me(text)', 'execute') then raise exception 'FAIL: anon cannot call kk_me'; end if;
  if has_schema_privilege('anon', 'kk', 'usage') then raise exception 'FAIL: anon can use schema kk'; end if;
  if has_table_privilege('anon', 'kk.participants', 'select') then raise exception 'FAIL: anon can read participants'; end if;

  ev := public.kk_create_event('Smoke test (deleted automatically)', now() + interval '1 day');
  eid := (ev ->> 'event_id')::uuid;
  adm := ev ->> 'admin_token';
  foreach t in array array['Test A', 'Test B', 'Test C'] loop
    toks := toks || (public.kk_join(eid, t, jsonb_build_array(jsonb_build_object('text', t || ' wish')), '') ->> 'token');
  end loop;
  perform public.kk_admin_draw(adm);
  for i in 1 .. 3 loop
    me := public.kk_me(toks[i]);
    if me #>> '{match,recipient_codename}' = me #>> '{match,my_codename}' then raise exception 'FAIL: self match'; end if;
    if me #>> '{match,recipient_name}' is not null then raise exception 'FAIL: name leaked'; end if;
    codes := codes || (me #>> '{match,my_codename}');
  end loop;
  if (select count(distinct c) from unnest(codes) c) <> 3 then raise exception 'FAIL: codenames not unique'; end if;
  if not (public.kk_reveal(eid) ->> 'locked')::boolean then raise exception 'FAIL: reveal not locked'; end if;
  if (select wishlist_enc::text like '%wish%' from kk.participants where event_id = eid limit 1) then
    raise exception 'FAIL: wishlist not encrypted';
  end if;

  delete from kk.events where id = eid;
  raise notice 'Smoke test passed; test group deleted.';
end $$;

select 'Smoke test passed' as result,
       (select count(*) from kk.events) as groups_in_database;

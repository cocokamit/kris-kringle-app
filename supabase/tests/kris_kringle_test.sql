-- Behaviour tests for the Kris Kringle functions. Run against a scratch database
-- that has the migration applied (see README). Everything runs as the "anon" role,
-- exactly like the browser does. Raises an exception on the first failure.

set role anon;

do $$
declare
  ev jsonb; eid uuid; adm text;
  toks text[] := '{}';
  t text; r jsonb; me jsonb;
  names text[] := array['Anna','Ben','Carla','Dan','Eve','Finn','Gia'];
  i int; n int;
  seen_codes text[] := '{}';
  ok boolean;
begin
  -- No direct table access for the browser.
  begin
    perform 1 from kk.participants;
    raise exception 'FAIL: anon could read kk.participants';
  exception when insufficient_privilege then null;
  end;

  -- Past party date refused.
  begin
    perform public.kk_create_event('Office', now() - interval '1 day');
    raise exception 'FAIL: past date accepted';
  exception when sqlstate 'P0001' then null;
  end;

  ev := public.kk_create_event('Office Kris Kringle', now() + interval '2 seconds', '₱500', 'Bring snacks!');
  eid := (ev ->> 'event_id')::uuid;
  adm := ev ->> 'admin_token';

  foreach t in array names loop
    r := public.kk_join(eid, t,
      jsonb_build_array(
        jsonb_build_object('text', t || '''s wish', 'link', 'https://example.com/' || t),
        jsonb_build_object('text', 'evil', 'link', 'javascript:alert(1)'),
        '"plain string item"'::jsonb,
        jsonb_build_object('text', '   ')),
      'size M');
    toks := toks || (r ->> 'token');
  end loop;

  -- Wishlist cleaning: 3 items kept, javascript: link stripped.
  me := public.kk_me(toks[1]);
  if jsonb_array_length(me #> '{me,wishlist,items}') <> 3 then raise exception 'FAIL: items %', me; end if;
  if me #>> '{me,wishlist,items,1,link}' <> '' then raise exception 'FAIL: js link kept'; end if;
  if me -> 'match' <> 'null'::jsonb then raise exception 'FAIL: match before draw'; end if;

  -- Duplicate name refused (case-insensitive).
  begin
    perform public.kk_join(eid, 'anna');
    raise exception 'FAIL: duplicate name accepted';
  exception when sqlstate 'P0001' then null;
  end;

  -- Bad tokens refused.
  begin
    perform public.kk_me('nope');
    raise exception 'FAIL: bad token accepted';
  exception when sqlstate 'P0001' then null;
  end;
  begin
    perform public.kk_admin(toks[1]);
    raise exception 'FAIL: participant token worked as admin';
  exception when sqlstate 'P0001' then null;
  end;

  -- Public event info and player pages show only a head count, never names.
  r := public.kk_event(eid);
  if (r ->> 'participant_count')::int <> 7 or r ? 'participants' or r::text ~ 'Ben' then
    raise exception 'FAIL: kk_event exposes names: %', r;
  end if;
  if public.kk_me(toks[1])::text ~ 'Ben' then raise exception 'FAIL: kk_me exposes other names'; end if;

  -- Organizer view carries no wishlists or codenames.
  r := public.kk_admin(adm);
  if jsonb_array_length(r -> 'people') <> 7 then raise exception 'FAIL: people count'; end if;
  if r::text ~ '''s wish|size M|codename' then raise exception 'FAIL: admin view leaks wishlist: %', r; end if;

  -- Names can be changed before the draw, but not to someone else's name.
  r := public.kk_update_name(toks[1], 'Annabelle');
  if public.kk_me(toks[1]) #>> '{me,name}' <> 'Annabelle' then raise exception 'FAIL: rename'; end if;
  begin
    perform public.kk_update_name(toks[1], 'BEN');
    raise exception 'FAIL: rename to taken name accepted';
  exception when sqlstate 'P0001' then null;
  end;
  perform public.kk_update_name(toks[1], 'annabelle');  -- changing only the case of your own name is fine
  r := public.kk_admin(adm);

  -- Remove someone, then draw.
  perform public.kk_admin_remove(adm, (select (x ->> 'id')::uuid from jsonb_array_elements(r -> 'people') x where x ->> 'name' = 'Gia'));
  n := 6;
  r := public.kk_admin_draw(adm);
  if (r ->> 'count')::int <> n then raise exception 'FAIL: draw count %', r; end if;

  -- Names are fixed after the draw.
  begin
    perform public.kk_update_name(toks[2], 'Benjamin');
    raise exception 'FAIL: rename after draw accepted';
  exception when sqlstate 'P0001' then null;
  end;

  -- Joining is closed after the draw.
  begin
    perform public.kk_join(eid, 'Late Larry');
    raise exception 'FAIL: joined after draw';
  exception when sqlstate 'P0001' then null;
  end;

  -- Undo works while nobody has looked.
  if not (public.kk_admin(adm) ->> 'can_undo_draw')::boolean then raise exception 'FAIL: cannot undo'; end if;
  perform public.kk_admin_undo_draw(adm);
  perform public.kk_admin_draw(adm);

  -- Each person: unique codename, never themselves, no names before the party.
  for i in 1 .. n loop
    me := public.kk_me(toks[i]);
    if me -> 'match' = 'null'::jsonb then raise exception 'FAIL: no match for %', i; end if;
    if me #>> '{match,my_codename}' = any(seen_codes) then raise exception 'FAIL: duplicate codename'; end if;
    seen_codes := seen_codes || (me #>> '{match,my_codename}');
    if me #>> '{match,recipient_codename}' = me #>> '{match,my_codename}' then raise exception 'FAIL: self match'; end if;
    if me #>> '{match,recipient_wishlist,items,0,text}' = names[i] || '''s wish' then raise exception 'FAIL: got own wishlist'; end if;
    if me #>> '{match,recipient_name}' is not null or me #>> '{match,santa_name}' is not null then
      raise exception 'FAIL: names leaked before party';
    end if;
  end loop;

  -- No mutual pairs: A's recipient's recipient is never A (n >= 3).
  -- (Checked via codenames: map each person's codename to their recipient's codename.)
  declare
    mine text; theirs text; j int; back text;
  begin
    for i in 1 .. n loop
      me := public.kk_me(toks[i]);
      mine := me #>> '{match,my_codename}';
      theirs := me #>> '{match,recipient_codename}';
      for j in 1 .. n loop
        r := public.kk_me(toks[j]);
        if r #>> '{match,my_codename}' = theirs then
          back := r #>> '{match,recipient_codename}';
          if back = mine then raise exception 'FAIL: mutual pair'; end if;
        end if;
      end loop;
    end loop;
  end;

  -- Undo is blocked once someone has looked.
  begin
    perform public.kk_admin_undo_draw(adm);
    raise exception 'FAIL: undo after viewing';
  exception when sqlstate 'P0001' then null;
  end;

  -- Party date cannot be pulled earlier after the draw.
  begin
    perform public.kk_admin_update_event(adm, 'Office Kris Kringle', now() + interval '1 second', '₱500', '');
    raise exception 'FAIL: party moved earlier';
  exception when sqlstate 'P0001' then null;
  end;

  -- Anonymous Q&A: giver 1 asks, the recipient sees it as "from Santa".
  perform public.kk_send_message(toks[1], 'recipient', 'What size?');
  ok := false;
  for i in 1 .. n loop
    me := public.kk_me(toks[i]);
    if jsonb_array_length(me #> '{match,from_santa}') = 1 then
      if me #>> '{match,from_santa,0,body}' <> 'What size?' then raise exception 'FAIL: msg body'; end if;
      perform public.kk_send_message(toks[i], 'santa', 'Medium please');
      ok := true;
    end if;
  end loop;
  if not ok then raise exception 'FAIL: message not delivered'; end if;
  me := public.kk_me(toks[1]);
  if jsonb_array_length(me #> '{match,to_recipient}') <> 2 then raise exception 'FAIL: reply missing %', me; end if;
  if (me #>> '{match,to_recipient,0,mine}')::boolean is not true then raise exception 'FAIL: mine flag'; end if;

  -- Reveal is locked before the party.
  r := public.kk_reveal(eid);
  if (r ->> 'locked')::boolean is not true or r ? 'chain' then raise exception 'FAIL: reveal not locked %', r; end if;

  -- Hand over to the next transaction (now() is fixed within one transaction).
  perform set_config('kk_test.eid', eid::text, false);
  perform set_config('kk_test.tok', toks[1], false);
  perform set_config('kk_test.n', n::text, false);
end $$;

select pg_sleep(2.2);

do $$
declare
  eid uuid := current_setting('kk_test.eid')::uuid;
  r jsonb; me jsonb;
begin
  r := public.kk_reveal(eid);
  if (r ->> 'locked')::boolean then raise exception 'FAIL: still locked'; end if;
  if jsonb_array_length(r -> 'chain') <> current_setting('kk_test.n')::int then raise exception 'FAIL: chain length %', r; end if;

  me := public.kk_me(current_setting('kk_test.tok'));
  if me #>> '{match,recipient_name}' is null or me #>> '{match,santa_name}' is null then
    raise exception 'FAIL: names not shown after party';
  end if;

  -- Wishlists close once the party starts.
  begin
    perform public.kk_update_wishlist(current_setting('kk_test.tok'), '[]'::jsonb, '');
    raise exception 'FAIL: wishlist edited after party';
  exception when sqlstate 'P0001' then null;
  end;

  raise notice 'ALL TESTS PASSED. Reveal chain: %', r -> 'chain';
end $$;

reset role;

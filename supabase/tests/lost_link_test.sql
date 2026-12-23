-- Tests for getting a new private link (migration 20261223000004). Runs as anon.
set role anon;

do $$
declare
  ev jsonb; eid uuid; adm text;
  ta text; tb text; tc text;
  req jsonb; req2 jsonb; req3 jsonb; a jsonb; rid uuid; anna uuid;
  me jsonb; st jsonb; msg text;
begin
  ev := public.kk_create_event('Lost link test', now() + interval '1 day');
  eid := (ev ->> 'event_id')::uuid;
  adm := ev ->> 'admin_token';
  ta := public.kk_join(eid, 'Anna', '[{"text":"Scarf"}]'::jsonb, '') ->> 'token';
  tb := public.kk_join(eid, 'Ben') ->> 'token';
  tc := public.kk_join(eid, 'Carla') ->> 'token';
  perform public.kk_admin_draw(adm);
  me := public.kk_me(ta);

  -- Asking works for any name, so it does not reveal who is in the group.
  req := public.kk_request_link(eid, '  anna ');
  if req ->> 'code' !~ '^[0-9]{4}$' or length(req ->> 'request_token') <> 48 then
    raise exception 'FAIL: bad request reply %', req;
  end if;
  req2 := public.kk_request_link(eid, 'Nobody Here');
  if req2 ->> 'code' is null then raise exception 'FAIL: unknown name should still get a code'; end if;
  begin
    perform public.kk_request_link(eid, '   ');
    raise exception 'FAIL: empty name accepted';
  exception when sqlstate 'P0001' then null;
  end;
  begin
    perform public.kk_request_link(gen_random_uuid(), 'Anna');
    raise exception 'FAIL: unknown event accepted';
  exception when sqlstate 'P0001' then null;
  end;

  st := public.kk_link_request_status(req ->> 'request_token');
  if st ->> 'status' <> 'pending' or st ->> 'code' <> req ->> 'code' then raise exception 'FAIL: status %', st; end if;
  if public.kk_link_request_status('made-up') ->> 'status' <> 'closed' then raise exception 'FAIL: made-up token'; end if;

  -- A pending request is not a working link yet.
  begin
    perform public.kk_me(req ->> 'request_token');
    raise exception 'FAIL: pending request token opened a private page';
  exception when sqlstate 'P0001' then null;
  end;

  -- Organizer sees both requests, the exact match pre-filled, and no secret token.
  a := public.kk_admin(adm);
  if jsonb_array_length(a -> 'link_requests') <> 2 then raise exception 'FAIL: requests %', a -> 'link_requests'; end if;
  if a::text ~ (req ->> 'request_token') then raise exception 'FAIL: organizer can see the new token'; end if;
  select (x ->> 'id')::uuid, (x ->> 'participant_id')::uuid into rid, anna
    from jsonb_array_elements(a -> 'link_requests') x where x ->> 'typed_name' = 'anna';
  if anna is null or anna::text <> (select p ->> 'id' from jsonb_array_elements(a -> 'people') p where p ->> 'name' = 'Anna') then
    raise exception 'FAIL: name match';
  end if;
  if (select x ->> 'participant_id' from jsonb_array_elements(a -> 'link_requests') x where x ->> 'typed_name' = 'Nobody Here') is not null then
    raise exception 'FAIL: unknown name matched someone';
  end if;

  -- Wrong organizer token, or someone from another group, is refused.
  begin
    perform public.kk_admin_approve_link('nope', rid, anna);
    raise exception 'FAIL: bad admin token approved';
  exception when sqlstate 'P0001' then null;
  end;
  begin
    perform public.kk_admin_approve_link(adm, rid, gen_random_uuid());
    raise exception 'FAIL: approved for a non-member';
  exception when sqlstate 'P0001' then null;
  end;

  perform public.kk_admin_approve_link(adm, rid, anna);

  -- The new link is the same person with the same match.
  if public.kk_link_request_status(req ->> 'request_token') ->> 'status' <> 'approved' then raise exception 'FAIL: not approved'; end if;
  if public.kk_me(req ->> 'request_token') -> 'match' ->> 'recipient_codename' <> me -> 'match' ->> 'recipient_codename'
     or public.kk_me(req ->> 'request_token') -> 'me' ->> 'name' <> 'Anna' then
    raise exception 'FAIL: new link shows something else';
  end if;

  -- The old link is dead and says why.
  begin
    perform public.kk_me(ta);
    raise exception 'FAIL: old link still works';
  exception when sqlstate 'P0001' then
    get stacked diagnostics msg = message_text;
    if msg !~ 'was replaced' then raise exception 'FAIL: old link message: %', msg; end if;
  end;
  begin
    perform public.kk_me('never-existed');
  exception when sqlstate 'P0001' then
    get stacked diagnostics msg = message_text;
    if msg !~ 'I lost my private link' then raise exception 'FAIL: invalid link message: %', msg; end if;
  end;

  -- Approving the same request twice does nothing.
  begin
    perform public.kk_admin_approve_link(adm, rid, anna);
    raise exception 'FAIL: request approved twice';
  exception when sqlstate 'P0001' then null;
  end;

  a := public.kk_admin(adm);
  if jsonb_array_length(a -> 'link_requests') <> 1 then raise exception 'FAIL: approved request still listed'; end if;
  if (select (p ->> 'links_replaced')::int from jsonb_array_elements(a -> 'people') p where p ->> 'name' = 'Anna') <> 1 then
    raise exception 'FAIL: replaced count';
  end if;

  -- Rejecting closes the other request.
  perform public.kk_admin_reject_link(adm, (a -> 'link_requests' -> 0 ->> 'id')::uuid);
  if public.kk_link_request_status(req2 ->> 'request_token') ->> 'status' <> 'closed' then raise exception 'FAIL: reject'; end if;
  if jsonb_array_length(public.kk_admin(adm) -> 'link_requests') <> 0 then raise exception 'FAIL: rejected still listed'; end if;

  -- The organizer can match a misspelled request by hand, and others are untouched.
  req3 := public.kk_request_link(eid, 'Bennn');
  a := public.kk_admin(adm);
  perform public.kk_admin_approve_link(adm, (a -> 'link_requests' -> 0 ->> 'id')::uuid,
    (select (p ->> 'id')::uuid from jsonb_array_elements(a -> 'people') p where p ->> 'name' = 'Ben'));
  if public.kk_me(req3 ->> 'request_token') -> 'me' ->> 'name' <> 'Ben' then raise exception 'FAIL: manual match'; end if;
  if public.kk_me(tc) -> 'me' ->> 'name' <> 'Carla' then raise exception 'FAIL: Carla affected'; end if;

  -- Messages still reach the right people after a link change (threads are keyed by person, not link).
  perform public.kk_send_message(req ->> 'request_token', 'recipient', 'Hi from Anna''s new link');
  if (public.kk_me(req ->> 'request_token') -> 'match' -> 'to_recipient' -> 0 ->> 'body') <> 'Hi from Anna''s new link' then
    raise exception 'FAIL: message after relink';
  end if;

  -- At most 30 open requests per group.
  for i in 1 .. 30 loop perform public.kk_request_link(eid, 'spam ' || i); end loop;
  begin
    perform public.kk_request_link(eid, 'one more');
    raise exception 'FAIL: request limit';
  exception when sqlstate 'P0001' then null;
  end;

  raise notice 'LOST LINK TESTS PASSED';
end $$;

reset role;
-- Clean up the test group.
delete from kk.events where name = 'Lost link test';

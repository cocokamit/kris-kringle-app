-- Lets a participant change their own name, but only before the draw.
create function public.kk_update_name(p_token text, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me kk.participants;
  e kk.events;
  v_name text := left(btrim(coalesce(p_name, '')), 40);
begin
  me := kk.participant_by_token(p_token);
  select * into e from kk.events where id = me.event_id for update;
  if e.status <> 'open' then
    perform kk.fail('Names can only be changed before the draw.');
  end if;
  if v_name = '' then perform kk.fail('Enter your name.'); end if;
  if exists (select 1 from kk.participants
             where event_id = e.id and id <> me.id and lower(display_name) = lower(v_name)) then
    perform kk.fail('Someone in this group already uses that name. Add an initial, like "' || v_name || ' B."');
  end if;
  update kk.participants set display_name = v_name where id = me.id;
  return jsonb_build_object('ok', true, 'name', v_name);
end $$;

revoke all on function public.kk_update_name(text, text) from public;
grant execute on function public.kk_update_name(text, text) to anon, authenticated;

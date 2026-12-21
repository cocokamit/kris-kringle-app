-- Public event info now carries only how many people have joined, never their
-- names. (The organizer page still lists names, through kk_admin.)
create or replace function kk.event_public(e kk.events) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', e.id,
    'name', e.name,
    'budget', e.budget,
    'message', e.message,
    'party_at', e.party_at,
    'status', e.status,
    'revealed', kk.is_revealed(e),
    'now', now(),
    'participant_count', (select count(*) from kk.participants p where p.event_id = e.id)
  )
$$;

revoke all on function kk.event_public(kk.events) from public;

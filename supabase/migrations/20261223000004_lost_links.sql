-- New private link for someone who lost theirs.
--
-- How it works
--   1. On the invite page, the person types their name and taps "Ask for a new
--      link". Their phone gets a fresh secret token (kept only on that phone)
--      and a 4-digit code to tell the organizer.
--   2. The organizer sees "<name> asked for a new link, code 1234". If the person
--      confirms the code (by chat or in person), the organizer approves.
--   3. The waiting phone now opens the private page with its own token. The old
--      link stops working and, if someone opens it, says it was replaced.
--
-- The organizer never sees the new link, so approving does not let them peek.
-- Faking a request would kill the real person's old link, and they would see
-- the "replaced" message, so it cannot be done quietly.
--
-- Anyone with the invite link can ask, and asking always "works", so it does
-- not reveal which names are in the group. Requests expire after a day.

create table kk.link_requests (
  id             uuid primary key default gen_random_uuid(),
  event_id       uuid not null references kk.events (id) on delete cascade,
  participant_id uuid references kk.participants (id) on delete set null, -- exact name match, if any
  typed_name     text not null check (char_length(typed_name) between 1 and 40),
  code           text not null check (code ~ '^[0-9]{4}$'),
  token_hash     bytea not null unique,
  created_at     timestamptz not null default now()
);
create index link_requests_event_idx on kk.link_requests (event_id, created_at);

-- Links that were replaced, so an old link gives a clear message.
create table kk.old_tokens (
  token_hash     bytea primary key,
  participant_id uuid not null references kk.participants (id) on delete cascade,
  replaced_at    timestamptz not null default now()
);
create index old_tokens_participant_idx on kk.old_tokens (participant_id);

alter table kk.link_requests enable row level security;
alter table kk.old_tokens    enable row level security;
revoke all on kk.link_requests, kk.old_tokens from public, anon, authenticated;

create or replace function kk.participant_by_token(p_token text) returns kk.participants
language plpgsql stable set search_path = '' as $$
declare
  r kk.participants;
  v_old timestamptz;
begin
  select * into r from kk.participants where token_hash = kk.hash_token(p_token);
  if not found then
    select replaced_at into v_old from kk.old_tokens where token_hash = kk.hash_token(p_token);
    if found then
      perform kk.fail('This private link was replaced by a new one on '
        || pg_catalog.to_char(v_old, 'Mon DD') || '. Use your new link. '
        || 'If you did not ask for a new link, tell the organizer.');
    end if;
    perform kk.fail('This private link is not valid. Check that you copied all of it. '
      || 'Lost it? Open the invite link and tap "I lost my private link".');
  end if;
  return r;
end $$;

create function kk.request_expired(r kk.link_requests) returns boolean
language sql stable set search_path = '' as $$
  select r.created_at < now() - interval '24 hours'
$$;

-- Step 1: the person who lost their link asks for a new one.
create function public.kk_request_link(p_event_id uuid, p_name text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  e kk.events;
  v_name text := left(btrim(coalesce(p_name, '')), 40);
  v_token text := kk.new_token();
  v_code text := pg_catalog.lpad((('x' || pg_catalog.encode(extensions.gen_random_bytes(2), 'hex'))::bit(16)::int % 10000)::text, 4, '0');
begin
  select * into e from kk.events where id = p_event_id for update;
  if not found then perform kk.fail('We could not find this Kris Kringle. Check the invite link.'); end if;
  if v_name = '' then perform kk.fail('Enter your name.'); end if;

  delete from kk.link_requests where event_id = e.id and created_at < now() - interval '24 hours';
  if (select count(*) from kk.link_requests where event_id = e.id) >= 30 then
    perform kk.fail('Too many people are waiting for a new link. Ask the organizer to check their page.');
  end if;

  insert into kk.link_requests (event_id, participant_id, typed_name, code, token_hash)
  values (e.id,
          (select id from kk.participants where event_id = e.id and lower(display_name) = lower(v_name)),
          v_name, v_code, kk.hash_token(v_token));

  return jsonb_build_object('request_token', v_token, 'code', v_code);
end $$;

-- The waiting phone checks this. 'approved' means the request token is now the
-- person's private link token.
create function public.kk_link_request_status(p_request_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r kk.link_requests;
begin
  if exists (select 1 from kk.participants where token_hash = kk.hash_token(p_request_token)) then
    return jsonb_build_object('status', 'approved');
  end if;
  select * into r from kk.link_requests where token_hash = kk.hash_token(p_request_token);
  if not found or kk.request_expired(r) then
    return jsonb_build_object('status', 'closed');
  end if;
  return jsonb_build_object('status', 'pending', 'code', r.code);
end $$;

-- Step 2: the organizer approves. p_participant_id says whose link it is; the
-- organizer can pick someone when the typed name was not an exact match.
create function public.kk_admin_approve_link(p_admin_token text, p_request_id uuid, p_participant_id uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  e kk.events;
  r kk.link_requests;
  p kk.participants;
begin
  e := kk.event_by_admin_token(p_admin_token);
  select * into r from kk.link_requests where id = p_request_id and event_id = e.id for update;
  if not found or kk.request_expired(r) then
    perform kk.fail('This request is no longer open. Ask the person to try again.');
  end if;
  select * into p from kk.participants where id = p_participant_id and event_id = e.id for update;
  if not found then perform kk.fail('Choose who this new link is for.'); end if;

  insert into kk.old_tokens (token_hash, participant_id) values (p.token_hash, p.id);
  delete from kk.link_requests where id = r.id;
  update kk.participants set token_hash = r.token_hash where id = p.id;
  return jsonb_build_object('ok', true);
end $$;

create function public.kk_admin_reject_link(p_admin_token text, p_request_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e kk.events;
begin
  e := kk.event_by_admin_token(p_admin_token);
  delete from kk.link_requests where id = p_request_id and event_id = e.id;
  return jsonb_build_object('ok', true);
end $$;

-- Organizer view, now with open link requests and a count of replaced links.
create or replace function public.kk_admin(p_admin_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e kk.events;
begin
  e := kk.event_by_admin_token(p_admin_token);
  return kk.event_public(e) || jsonb_build_object(
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id,
               'name', p.display_name,
               'has_wishlist', p.has_wishlist,
               'viewed', p.viewed_at is not null,
               'links_replaced', (select count(*) from kk.old_tokens o where o.participant_id = p.id),
               'joined_at', p.joined_at) order by p.joined_at)
      from kk.participants p where p.event_id = e.id), '[]'::jsonb),
    'link_requests', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', r.id,
               'typed_name', r.typed_name,
               'code', r.code,
               'participant_id', r.participant_id,
               'created_at', r.created_at) order by r.created_at)
      from kk.link_requests r
      where r.event_id = e.id and not kk.request_expired(r)), '[]'::jsonb),
    'can_undo_draw', e.status = 'drawn'
                     and not exists (select 1 from kk.participants where event_id = e.id and viewed_at is not null)
                     and not exists (select 1 from kk.messages where event_id = e.id)
  );
end $$;

revoke all on function kk.request_expired(kk.link_requests) from public;

do $$
declare f text;
begin
  foreach f in array array[
    'kk_request_link(uuid,text)',
    'kk_link_request_status(text)',
    'kk_admin_approve_link(text,uuid,uuid)',
    'kk_admin_reject_link(text,uuid)'
  ] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

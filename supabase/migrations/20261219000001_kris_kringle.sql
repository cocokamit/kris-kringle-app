-- Kris Kringle: schema and server functions.
--
-- Privacy model
--   * All tables live in the private schema "kk". It is not exposed through the
--     Supabase API, and anon/authenticated have no rights on it.
--   * The browser can only call the kk_* functions in "public". Each one checks a
--     secret link token and returns only what that person may see.
--   * Wishlists, codenames and who-gives-to-whom are stored ENCRYPTED with a
--     random per-event key. The Table Editor shows only ciphertext, so the
--     project owner (who may also be playing) never sees the pairs by accident.
--   * Secret link tokens are stored only as SHA-256 hashes.
--   * The reveal is locked by the database clock until the party time.
--
-- Run it once. It only creates the "kk" schema and the public.kk_* functions and
-- touches nothing else. To remove the app completely, run supabase/uninstall.sql.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists kk;
revoke all on schema kk from public;
revoke all on schema kk from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table kk.events (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (char_length(name) between 1 and 80),
  budget           text not null default '' check (char_length(budget) <= 40),
  message          text not null default '' check (char_length(message) <= 500),
  party_at         timestamptz not null,
  status           text not null default 'open' check (status in ('open', 'drawn')),
  admin_token_hash bytea not null unique,
  drawn_at         timestamptz,
  created_at       timestamptz not null default now()
);

-- The per-event encryption key, kept apart from the rows it protects.
create table kk.event_secrets (
  event_id uuid primary key references kk.events (id) on delete cascade,
  enc_key  text not null
);

create table kk.participants (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references kk.events (id) on delete cascade,
  display_name  text not null check (char_length(display_name) between 1 and 40),
  token_hash    bytea not null unique,
  wishlist_enc  bytea,             -- {"items":[{"text","link"}],"notes":""}
  has_wishlist  boolean not null default false,
  codename_enc  bytea,             -- this person's own codename
  receiver_enc  bytea,             -- id of the person they buy for
  santa_enc     bytea,             -- id of the person buying for them
  viewed_at     timestamptz,       -- first time they opened their match
  joined_at     timestamptz not null default now()
);
create unique index participants_event_name_key on kk.participants (event_id, lower(display_name));
create index participants_event_idx on kk.participants (event_id);

-- Anonymous Q&A between a giver and their recipient.
-- "thread" is an HMAC of the giver's id under the event key: without the key it
-- cannot be tied to anyone.
create table kk.messages (
  id         bigint generated always as identity primary key,
  event_id   uuid not null references kk.events (id) on delete cascade,
  thread     text not null,
  from_giver boolean not null,
  body_enc   bytea not null,
  created_at timestamptz not null default now()
);
create index messages_thread_idx on kk.messages (event_id, thread, created_at);

alter table kk.events        enable row level security;
alter table kk.event_secrets enable row level security;
alter table kk.participants  enable row level security;
alter table kk.messages      enable row level security;

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable from the API: the kk schema is closed)
-- ---------------------------------------------------------------------------

create function kk.hash_token(t text) returns bytea
language sql immutable set search_path = '' as $$
  select pg_catalog.sha256(pg_catalog.convert_to(coalesce(t, ''), 'UTF8'))
$$;

create function kk.new_token() returns text
language sql volatile set search_path = '' as $$
  select pg_catalog.encode(extensions.gen_random_bytes(24), 'hex')
$$;

create function kk.enc(v text, k text) returns bytea
language sql volatile set search_path = '' as $$
  select case when v is null then null
              else extensions.pgp_sym_encrypt(v, k, 'cipher-algo=aes256, s2k-mode=1') end
$$;

create function kk.dec(v bytea, k text) returns text
language sql immutable set search_path = '' as $$
  select case when v is null then null else extensions.pgp_sym_decrypt(v, k) end
$$;

create function kk.event_key(e uuid) returns text
language sql stable set search_path = '' as $$
  select enc_key from kk.event_secrets where event_id = e
$$;

create function kk.thread_for(giver uuid, k text) returns text
language sql immutable set search_path = '' as $$
  select pg_catalog.encode(extensions.hmac(giver::text, k, 'sha256'), 'hex')
$$;

create function kk.fail(msg text) returns void
language plpgsql set search_path = '' as $$
begin
  raise exception using message = msg, errcode = 'P0001';
end $$;

create function kk.is_revealed(e kk.events) returns boolean
language sql stable set search_path = '' as $$
  select e.status = 'drawn' and now() >= e.party_at
$$;

-- Keep only well-formed wishlist items; links must be http(s).
create function kk.clean_items(items jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  out_items jsonb := '[]'::jsonb;
  it jsonb;
  t text;
  l text;
begin
  if items is null or jsonb_typeof(items) <> 'array' then
    return out_items;
  end if;
  for it in select value from jsonb_array_elements(items) loop
    exit when jsonb_array_length(out_items) >= 10;
    if jsonb_typeof(it) = 'object' then
      t := btrim(coalesce(it ->> 'text', ''));
      l := btrim(coalesce(it ->> 'link', ''));
    elsif jsonb_typeof(it) = 'string' then
      t := btrim(it #>> '{}');
      l := '';
    else
      continue;
    end if;
    continue when t = '';
    t := left(t, 200);
    if l !~* '^https?://[^[:space:]]+$' or char_length(l) > 500 then
      l := '';
    end if;
    out_items := out_items || jsonb_build_array(jsonb_build_object('text', t, 'link', l));
  end loop;
  return out_items;
end $$;

create function kk.wishlist_json(items jsonb, notes text) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object('items', kk.clean_items(items),
                            'notes', left(btrim(coalesce(notes, '')), 500))
$$;

create function kk.event_public(e kk.events) returns jsonb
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
    'participants', coalesce((
      select jsonb_agg(p.display_name order by lower(p.display_name))
      from kk.participants p where p.event_id = e.id), '[]'::jsonb)
  )
$$;

create function kk.participant_by_token(p_token text) returns kk.participants
language plpgsql stable set search_path = '' as $$
declare r kk.participants;
begin
  select * into r from kk.participants where token_hash = kk.hash_token(p_token);
  if not found then
    perform kk.fail('This private link is not valid. Check that you copied all of it.');
  end if;
  return r;
end $$;

create function kk.event_by_admin_token(p_token text) returns kk.events
language plpgsql stable set search_path = '' as $$
declare r kk.events;
begin
  select * into r from kk.events where admin_token_hash = kk.hash_token(p_token);
  if not found then
    perform kk.fail('This organizer link is not valid. Check that you copied all of it.');
  end if;
  return r;
end $$;

create function kk.thread_messages(p_event uuid, p_thread text, k text, p_viewer_is_giver boolean)
returns jsonb
language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'mine', m.from_giver = p_viewer_is_giver,
           'body', kk.dec(m.body_enc, k),
           'at', m.created_at) order by m.created_at, m.id), '[]'::jsonb)
  from kk.messages m
  where m.event_id = p_event and m.thread = p_thread
$$;

-- Codename word lists: 40 x 40 = 1,600 unique pairs before numbering kicks in.
create function kk.codename_words(which text) returns text[]
language sql immutable set search_path = '' as $$
  select case which
    when 'adj' then array[
      'Jolly','Merry','Cozy','Twinkling','Sparkly','Frosty','Snowy','Glittering',
      'Cheerful','Sleepy','Fuzzy','Toasty','Dashing','Prancing','Jingly','Shimmering',
      'Starry','Sugary','Peppermint','Velvet','Golden','Silver','Crimson','Evergreen',
      'Wintry','Gleaming','Bouncy','Giggly','Whimsical','Moonlit','Candlelit','Snuggly',
      'Festive','Twirling','Humming','Dancing','Rosy','Minty','Crunchy','Fluffy']
    else array[
      'Snowman','Reindeer','Penguin','Gingerbread','Elf','Snowflake','Candy Cane','Mistletoe',
      'Nutcracker','Polar Bear','Snow Owl','Sleigh','Lantern','Pinecone','Cocoa','Marshmallow',
      'Mitten','Snow Globe','Star','Bell','Wreath','Fox','Hedgehog','Robin',
      'Sugarplum','Icicle','Chestnut','Ornament','Teddy Bear','Firefly','Cupcake','Muffin',
      'Walrus','Husky','Cardinal','Snow Leopard','Yeti','Comet','Pudding','Pretzel']
  end
$$;

-- ---------------------------------------------------------------------------
-- Public API (called from the browser with the anon key)
-- ---------------------------------------------------------------------------

-- Organizer creates an event. Returns the organizer's secret token once.
create function public.kk_create_event(
  p_name text, p_party_at timestamptz, p_budget text default '', p_message text default ''
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_token text := kk.new_token();
  v_id uuid;
begin
  if btrim(coalesce(p_name, '')) = '' then perform kk.fail('Give your Kris Kringle a name.'); end if;
  if p_party_at is null or p_party_at <= now() then
    perform kk.fail('The party date must be in the future.');
  end if;

  insert into kk.events (name, budget, message, party_at, admin_token_hash)
  values (left(btrim(p_name), 80), left(btrim(coalesce(p_budget, '')), 40),
          left(btrim(coalesce(p_message, '')), 500), p_party_at, kk.hash_token(v_token))
  returning id into v_id;

  insert into kk.event_secrets (event_id, enc_key)
  values (v_id, pg_catalog.encode(extensions.gen_random_bytes(32), 'hex'));

  return jsonb_build_object('event_id', v_id, 'admin_token', v_token);
end $$;

-- Public event info for the invite and reveal pages: no wishlists, no pairs.
create function public.kk_event(p_event_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e kk.events;
begin
  select * into e from kk.events where id = p_event_id;
  if not found then perform kk.fail('We could not find this Kris Kringle. Check the invite link.'); end if;
  return kk.event_public(e);
end $$;

-- Join with the invite link. Returns this person's secret token once.
create function public.kk_join(
  p_event_id uuid, p_name text, p_items jsonb default '[]'::jsonb, p_notes text default ''
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  e kk.events;
  k text;
  v_name text := left(btrim(coalesce(p_name, '')), 40);
  v_wish jsonb := kk.wishlist_json(p_items, p_notes);
  v_token text := kk.new_token();
begin
  select * into e from kk.events where id = p_event_id for update;
  if not found then perform kk.fail('We could not find this Kris Kringle. Check the invite link.'); end if;
  if e.status <> 'open' then perform kk.fail('The names have already been drawn, so this group is closed. Ask the organizer.'); end if;
  if v_name = '' then perform kk.fail('Enter your name.'); end if;
  if exists (select 1 from kk.participants where event_id = e.id and lower(display_name) = lower(v_name)) then
    perform kk.fail('Someone in this group already uses that name. Add an initial, like "' || v_name || ' B."');
  end if;
  if (select count(*) from kk.participants where event_id = e.id) >= 500 then
    perform kk.fail('This group is full.');
  end if;

  k := kk.event_key(e.id);
  insert into kk.participants (event_id, display_name, token_hash, wishlist_enc, has_wishlist)
  values (e.id, v_name, kk.hash_token(v_token), kk.enc(v_wish::text, k),
          jsonb_array_length(v_wish -> 'items') > 0 or (v_wish ->> 'notes') <> '');

  return jsonb_build_object('token', v_token);
end $$;

-- Everything one participant may see, and nothing more.
create function public.kk_me(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me kk.participants;
  e kk.events;
  k text;
  rcv kk.participants;
  v_santa uuid;
  v_revealed boolean;
  v_match jsonb := null;
begin
  me := kk.participant_by_token(p_token);
  select * into e from kk.events where id = me.event_id;
  k := kk.event_key(e.id);
  v_revealed := kk.is_revealed(e);

  if e.status = 'drawn' then
    select * into rcv from kk.participants where id = kk.dec(me.receiver_enc, k)::uuid;
    v_santa := kk.dec(me.santa_enc, k)::uuid;
    v_match := jsonb_build_object(
      'my_codename', kk.dec(me.codename_enc, k),
      'recipient_codename', kk.dec(rcv.codename_enc, k),
      'recipient_wishlist', coalesce(kk.dec(rcv.wishlist_enc, k)::jsonb, kk.wishlist_json(null, null)),
      'recipient_name', case when v_revealed then rcv.display_name end,
      'santa_name', case when v_revealed then (select display_name from kk.participants where id = v_santa) end,
      'to_recipient', kk.thread_messages(e.id, kk.thread_for(me.id, k), k, true),
      'from_santa', kk.thread_messages(e.id, kk.thread_for(v_santa, k), k, false)
    );
    if me.viewed_at is null then
      update kk.participants set viewed_at = now() where id = me.id;
    end if;
  end if;

  return jsonb_build_object(
    'event', kk.event_public(e),
    'me', jsonb_build_object(
      'name', me.display_name,
      'wishlist', coalesce(kk.dec(me.wishlist_enc, k)::jsonb, kk.wishlist_json(null, null))),
    'match', v_match
  );
end $$;

create function public.kk_update_wishlist(p_token text, p_items jsonb, p_notes text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me kk.participants;
  e kk.events;
  v_wish jsonb := kk.wishlist_json(p_items, p_notes);
begin
  me := kk.participant_by_token(p_token);
  select * into e from kk.events where id = me.event_id;
  if now() >= e.party_at then perform kk.fail('The party has started, so wishlists are closed.'); end if;
  update kk.participants
     set wishlist_enc = kk.enc(v_wish::text, kk.event_key(e.id)),
         has_wishlist = jsonb_array_length(v_wish -> 'items') > 0 or (v_wish ->> 'notes') <> ''
   where id = me.id;
  return jsonb_build_object('ok', true);
end $$;

-- p_to: 'recipient' (I am the giver) or 'santa' (I am the receiver).
create function public.kk_send_message(p_token text, p_to text, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me kk.participants;
  e kk.events;
  k text;
  v_thread text;
  v_body text := left(btrim(coalesce(p_body, '')), 500);
begin
  me := kk.participant_by_token(p_token);
  select * into e from kk.events where id = me.event_id;
  if e.status <> 'drawn' then perform kk.fail('Messages open after the names are drawn.'); end if;
  if v_body = '' then perform kk.fail('Write a message first.'); end if;
  k := kk.event_key(e.id);

  if p_to = 'recipient' then
    v_thread := kk.thread_for(me.id, k);
  elsif p_to = 'santa' then
    v_thread := kk.thread_for(kk.dec(me.santa_enc, k)::uuid, k);
  else
    perform kk.fail('Unknown recipient.');
  end if;

  if (select count(*) from kk.messages where event_id = e.id and thread = v_thread) >= 100 then
    perform kk.fail('This conversation has reached its limit of 100 messages.');
  end if;

  insert into kk.messages (event_id, thread, from_giver, body_enc)
  values (e.id, v_thread, p_to = 'recipient', kk.enc(v_body, k));
  return jsonb_build_object('ok', true);
end $$;

-- Organizer view: names and progress only. Never wishlists, codenames or pairs.
create function public.kk_admin(p_admin_token text) returns jsonb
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
               'joined_at', p.joined_at) order by p.joined_at)
      from kk.participants p where p.event_id = e.id), '[]'::jsonb),
    'can_undo_draw', e.status = 'drawn'
                     and not exists (select 1 from kk.participants where event_id = e.id and viewed_at is not null)
                     and not exists (select 1 from kk.messages where event_id = e.id)
  );
end $$;

create function public.kk_admin_update_event(
  p_admin_token text, p_name text, p_party_at timestamptz, p_budget text, p_message text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e kk.events;
begin
  e := kk.event_by_admin_token(p_admin_token);
  if btrim(coalesce(p_name, '')) = '' then perform kk.fail('Give your Kris Kringle a name.'); end if;
  if p_party_at is null or p_party_at <= now() then perform kk.fail('The party date must be in the future.'); end if;
  -- Stops anyone (organizer included) from pulling the reveal forward to peek.
  if e.status = 'drawn' and p_party_at < e.party_at then
    perform kk.fail('After the draw, the party can only be moved later, never earlier.');
  end if;
  update kk.events
     set name = left(btrim(p_name), 80), party_at = p_party_at,
         budget = left(btrim(coalesce(p_budget, '')), 40),
         message = left(btrim(coalesce(p_message, '')), 500)
   where id = e.id;
  return jsonb_build_object('ok', true);
end $$;

create function public.kk_admin_remove(p_admin_token text, p_participant_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e kk.events;
begin
  e := kk.event_by_admin_token(p_admin_token);
  if e.status <> 'open' then perform kk.fail('You cannot remove people after the draw. Undo the draw first.'); end if;
  delete from kk.participants where id = p_participant_id and event_id = e.id;
  return jsonb_build_object('ok', true);
end $$;

-- The draw: one random loop through everyone (nobody gets themselves, no
-- two people get each other), plus a unique codename per person.
create function public.kk_admin_draw(p_admin_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  e kk.events;
  k text;
  ids uuid[];
  adjs text[];
  nouns text[];
  n int;
  i int;
  q int;
  r int;
  v_code text;
begin
  e := kk.event_by_admin_token(p_admin_token);
  perform 1 from kk.events where id = e.id for update;
  select * into e from kk.events where id = e.id;
  if e.status <> 'open' then perform kk.fail('The names have already been drawn.'); end if;

  -- gen_random_uuid() draws from a cryptographically strong source.
  select array_agg(id order by gen_random_uuid()) into ids
  from kk.participants where event_id = e.id;
  n := coalesce(array_length(ids, 1), 0);
  if n < 3 then perform kk.fail('You need at least 3 people to keep everyone anonymous.'); end if;

  select array_agg(w order by gen_random_uuid()) into adjs  from unnest(kk.codename_words('adj')) w;
  select array_agg(w order by gen_random_uuid()) into nouns from unnest(kk.codename_words('noun')) w;
  k := kk.event_key(e.id);

  for i in 0 .. n - 1 loop
    -- (r, (r + q) mod 40) is a distinct word pair for every i below 1,600.
    r := i % 40;
    q := (i / 40) % 40;
    v_code := adjs[r + 1] || ' ' || nouns[((r + q) % 40) + 1];
    if i >= 1600 then v_code := v_code || ' ' || (i / 1600 + 1)::text; end if;

    update kk.participants
       set codename_enc = kk.enc(v_code, k),
           receiver_enc = kk.enc(ids[((i + 1) % n) + 1]::text, k),
           santa_enc    = kk.enc(ids[((i - 1 + n) % n) + 1]::text, k),
           viewed_at    = null
     where id = ids[i + 1];
  end loop;

  update kk.events set status = 'drawn', drawn_at = now() where id = e.id;
  return jsonb_build_object('ok', true, 'count', n);
end $$;

-- Only possible while nobody has opened their match yet.
create function public.kk_admin_undo_draw(p_admin_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e kk.events;
begin
  e := kk.event_by_admin_token(p_admin_token);
  perform 1 from kk.events where id = e.id for update;
  if e.status <> 'drawn' then perform kk.fail('The names have not been drawn yet.'); end if;
  if exists (select 1 from kk.participants where event_id = e.id and viewed_at is not null)
     or exists (select 1 from kk.messages where event_id = e.id) then
    perform kk.fail('Someone has already seen their match, so the draw cannot be undone.');
  end if;
  update kk.participants set codename_enc = null, receiver_enc = null, santa_enc = null
   where event_id = e.id;
  update kk.events set status = 'open', drawn_at = null where id = e.id;
  return jsonb_build_object('ok', true);
end $$;

-- The big reveal. Locked by the database clock until the party starts.
create function public.kk_reveal(p_event_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  e kk.events;
  k text;
  v_start uuid;
  v_cur uuid;
  p kk.participants;
  rcv kk.participants;
  chain jsonb := '[]'::jsonb;
  guard int := 0;
begin
  select * into e from kk.events where id = p_event_id;
  if not found then perform kk.fail('We could not find this Kris Kringle.'); end if;
  if not kk.is_revealed(e) then
    return kk.event_public(e) || jsonb_build_object('locked', true);
  end if;

  k := kk.event_key(e.id);
  select id into v_start from kk.participants where event_id = e.id order by lower(display_name) limit 1;
  v_cur := v_start;
  loop
    select * into p from kk.participants where id = v_cur;
    select * into rcv from kk.participants where id = kk.dec(p.receiver_enc, k)::uuid;
    chain := chain || jsonb_build_array(jsonb_build_object(
      'name', rcv.display_name,
      'codename', kk.dec(rcv.codename_enc, k),
      'santa', p.display_name));
    v_cur := rcv.id;
    guard := guard + 1;
    exit when v_cur = v_start or guard > 1000;
  end loop;

  return kk.event_public(e) || jsonb_build_object('locked', false, 'chain', chain);
end $$;

-- ---------------------------------------------------------------------------
-- Permissions: helpers are private; only the public API is callable.
-- ---------------------------------------------------------------------------

revoke all on all functions in schema kk from public;
revoke all on all tables in schema kk from public, anon, authenticated;

do $$
declare f text;
begin
  foreach f in array array[
    'kk_create_event(text,timestamptz,text,text)',
    'kk_event(uuid)',
    'kk_join(uuid,text,jsonb,text)',
    'kk_me(text)',
    'kk_update_wishlist(text,jsonb,text)',
    'kk_send_message(text,text,text)',
    'kk_admin(text)',
    'kk_admin_update_event(text,text,timestamptz,text,text)',
    'kk_admin_remove(text,uuid)',
    'kk_admin_draw(text)',
    'kk_admin_undo_draw(text)',
    'kk_reveal(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;

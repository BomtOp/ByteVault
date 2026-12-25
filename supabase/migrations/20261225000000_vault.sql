-- Byte Vault.
--
-- Tables live in the private schema "archive", which the data API does not serve.
-- The site's server is the only caller. It uses the functions at the bottom,
-- which only service_role may run, so a browser cannot reach any of this.
-- Codes, tickets and session tokens arrive already hashed.

create schema archive;
revoke all on schema archive from public;

create table archive.albums (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  title text not null check (length(trim(title)) between 1 and 120),
  category text check (category in ('fests', 'talks', 'workshops', 'competitions', 'campus')),
  -- Written "2026-27". Empty until the club confirms it.
  academic_year text check (
    academic_year ~ '^20\d\d-\d\d$' and right(academic_year, 2)::int = (substring(academic_year, 3, 2)::int + 1) % 100
  ),
  event_date date,
  -- For dates that are only partly known, such as "12 March".
  date_note text check (length(date_note) <= 40),
  summary text check (length(summary) <= 600),
  -- The drawn stand-in shown until the album has a cover.
  frame text not null default '01' check (frame ~ '^(0[1-9]|10)$'),
  drive_folder_id text check (drive_folder_id ~ '^[\w-]{20,80}$'),
  cover_drive_id text check (cover_drive_id ~ '^[\w-]{20,80}$'),
  -- Higher is newer. Many dates are unknown, so this decides the order.
  position int not null,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

create table archive.photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid not null references archive.albums on delete cascade,
  drive_id text not null check (drive_id ~ '^[\w-]{20,80}$'),
  position int not null,
  alt text not null default '' check (length(alt) <= 300),
  -- Previews are the few photos anyone may see.
  preview boolean not null default false,
  unique (album_id, drive_id)
);
create index photos_in_order on archive.photos (album_id, position);

-- One person who has unlocked the archive.
create table archive.viewers (
  id uuid primary key default gen_random_uuid(),
  -- Instagram's id for this person, as seen by the club's account. Empty when a person approved them by hand.
  instagram_id text unique,
  username text not null check (length(username) between 1 and 60),
  follows boolean not null default true,
  checked_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table archive.unlocks (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  -- Known only to the browser that asked, so nobody else can collect the result.
  ticket_hash text not null unique,
  ip_hash text not null,
  state text not null default 'waiting' check (state in ('waiting', 'checking', 'not_following', 'approved', 'rejected', 'claimed')),
  sender_id text,
  viewer_id uuid references archive.viewers on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_check_at timestamptz
);
create index unlocks_by_ip on archive.unlocks (ip_hash, created_at);
create index unlocks_by_viewer on archive.unlocks (viewer_id);

create table archive.sessions (
  token_hash text primary key,
  viewer_id uuid not null references archive.viewers on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_by_viewer on archive.sessions (viewer_id, created_at);

create table archive.team (
  -- The person's id in Supabase Auth.
  user_id uuid primary key,
  name text not null check (length(name) between 1 and 80),
  role text not null check (role in ('admin', 'member')),
  created_at timestamptz not null default now()
);

create table archive.team_sessions (
  token_hash text primary key,
  user_id uuid not null references archive.team on delete cascade,
  expires_at timestamptz not null
);
create index team_sessions_by_user on archive.team_sessions (user_id);

create table archive.audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  action text not null,
  detail jsonb not null default '{}'
);

-- Everything below is belt and braces: the schema is private already.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'archive' loop
    execute format('alter table archive.%I enable row level security', t);
    execute format('revoke all on archive.%I from public, anon, authenticated', t);
  end loop;
end $$;
grant usage on schema archive to service_role;
grant select, insert, update, delete on all tables in schema archive to service_role;
revoke update, delete on archive.audit from service_role;

-- ---------------------------------------------------------------- gallery

create function public.list_albums() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'slug', a.slug, 'title', a.title, 'category', a.category, 'year', a.academic_year, 'date', a.event_date,
    'dateNote', a.date_note, 'summary', a.summary, 'frame', a.frame, 'cover', a.cover_drive_id is not null,
    'photoCount', (select count(*) from archive.photos p where p.album_id = a.id)
  ) order by a.position desc), '[]')
  from archive.albums a where a.published
$$;

-- A live session of someone who follows. A weekly check that is three days late closes the door until it is done.
create function archive.has_access(p_token_hash text) returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from archive.sessions s join archive.viewers v on v.id = s.viewer_id
    where s.token_hash = p_token_hash and s.expires_at > now() and v.follows
      and (v.instagram_id is null or v.checked_at > now() - interval '10 days')
  )
$$;

-- Previews for everyone. The rest only when the server has checked the session. Albums can hold thousands, so it comes in pages.
create function public.album_photos(p_slug text, p_token_hash text, p_from int) returns jsonb language sql stable set search_path = '' as $$
  with seen as (
    select p.id, p.alt, p.position
    from archive.photos p join archive.albums a on a.id = p.album_id
    where a.slug = p_slug and a.published and (p.preview or (select archive.has_access(p_token_hash)))
  ), page as (
    select * from seen order by position, id limit 60 offset greatest(p_from, 0)
  )
  select jsonb_build_object('total', (select count(*) from seen),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'alt', alt) order by position, id) from page), '[]'))
$$;

-- The one door to a photo's Drive id. A locked photo and a missing one look the same.
create function public.photo_source(p_id uuid, p_token_hash text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('driveId', p.drive_id, 'preview', p.preview)
  from archive.photos p join archive.albums a on a.id = p.album_id
  where p.id = p_id and a.published and (p.preview or archive.has_access(p_token_hash))
$$;

create function public.cover_source(p_slug text) returns text language sql stable set search_path = '' as $$
  select cover_drive_id from archive.albums where slug = p_slug and published
$$;

-- -------------------------------------------------------------- unlocking

-- A whole campus can share one address, so the limit is generous.
create function public.start_unlock(p_code_hash text, p_ticket_hash text, p_ip_hash text, p_minutes int) returns boolean
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_ip_hash));
  delete from archive.unlocks where expires_at < now() - interval '2 days';
  if (select count(*) from archive.unlocks where ip_hash = p_ip_hash and created_at > now() - interval '10 minutes') >= 60 then
    return false;
  end if;
  insert into archive.unlocks (code_hash, ticket_hash, ip_hash, expires_at)
  values (p_code_hash, p_ticket_hash, p_ip_hash, now() + make_interval(mins => p_minutes));
  return true;
end $$;

-- Someone sent a code by message. Returns what to do about it.
create function public.receive_code(p_code_hash text, p_sender_id text) returns jsonb
language plpgsql set search_path = '' as $$
declare u archive.unlocks;
begin
  select * into u from archive.unlocks where code_hash = p_code_hash for update;
  if u.id is null then return jsonb_build_object('result', 'unknown'); end if;
  if u.state in ('approved', 'claimed', 'rejected') then return jsonb_build_object('result', 'used'); end if;
  if u.expires_at <= now() then return jsonb_build_object('result', 'expired'); end if;
  if u.sender_id is not null and u.sender_id <> p_sender_id then return jsonb_build_object('result', 'used'); end if;
  update archive.unlocks set sender_id = p_sender_id, state = 'checking', last_check_at = now(),
    -- Time to follow the club and come back.
    expires_at = greatest(expires_at, now() + interval '10 minutes')
  where id = u.id;
  return jsonb_build_object('result', 'check', 'unlock', u.id);
end $$;

-- What Instagram said about the sender of an unlock.
create function public.settle_unlock(p_unlock uuid, p_username text, p_follows boolean) returns boolean
language plpgsql set search_path = '' as $$
declare u archive.unlocks; v uuid;
begin
  select * into u from archive.unlocks where id = p_unlock and state in ('checking', 'not_following') and expires_at > now() for update;
  if u.id is null then return false; end if;
  if not p_follows then
    update archive.unlocks set state = 'not_following' where id = u.id;
    update archive.viewers set follows = false, checked_at = now() where instagram_id = u.sender_id;
    return true;
  end if;
  insert into archive.viewers (instagram_id, username) values (u.sender_id, p_username)
  on conflict (instagram_id) do update set username = excluded.username, follows = true, checked_at = now()
  returning id into v;
  update archive.unlocks set state = 'approved', viewer_id = v where id = u.id;
  return true;
end $$;

-- What the waiting browser sees. "recheck" is filled in when it is time to ask Instagram again.
create function public.unlock_status(p_ticket_hash text) returns jsonb
language plpgsql set search_path = '' as $$
declare u archive.unlocks; again boolean := false;
begin
  select * into u from archive.unlocks where ticket_hash = p_ticket_hash for update;
  if u.id is null then return null; end if;
  if u.state in ('waiting', 'checking', 'not_following') and u.expires_at <= now() then
    return jsonb_build_object('state', 'expired');
  end if;
  if u.state in ('checking', 'not_following') and u.sender_id is not null and u.last_check_at < now() - interval '8 seconds' then
    update archive.unlocks set last_check_at = now() where id = u.id;
    again := true;
  end if;
  return jsonb_build_object('state', u.state, 'expiresAt', u.expires_at,
    'recheck', case when again then jsonb_build_object('unlock', u.id, 'sender', u.sender_id) end);
end $$;

-- Turns an approval into a session, once. A fourth device signs out the oldest.
create function public.claim_unlock(p_ticket_hash text, p_token_hash text) returns boolean
language plpgsql set search_path = '' as $$
declare v uuid;
begin
  update archive.unlocks set state = 'claimed'
  where ticket_hash = p_ticket_hash and state = 'approved' and expires_at > now() - interval '1 day'
  returning viewer_id into v;
  if v is null then return false; end if;
  perform 1 from archive.viewers where id = v for update;
  delete from archive.sessions where viewer_id = v and expires_at <= now();
  delete from archive.sessions where token_hash in (
    select token_hash from archive.sessions where viewer_id = v order by created_at desc offset 2
  );
  insert into archive.sessions (token_hash, viewer_id, expires_at) values (p_token_hash, v, now() + interval '30 days');
  return true;
end $$;

-- "due" means the weekly follow check has come round. People approved by hand have no Instagram id to check.
create function public.viewer_session(p_token_hash text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('viewer', v.id, 'username', v.username, 'expiresAt', s.expires_at, 'sender', v.instagram_id,
    'due', v.instagram_id is not null and v.checked_at < now() - interval '7 days',
    'overdue', v.instagram_id is not null and v.checked_at < now() - interval '10 days')
  from archive.sessions s join archive.viewers v on v.id = s.viewer_id
  where s.token_hash = p_token_hash and s.expires_at > now() and v.follows
$$;

create function public.record_follow(p_viewer uuid, p_follows boolean) returns void
language plpgsql set search_path = '' as $$
begin
  update archive.viewers set follows = p_follows, checked_at = now() where id = p_viewer;
  if not p_follows then delete from archive.sessions where viewer_id = p_viewer; end if;
end $$;

create function public.end_session(p_token_hash text) returns void language sql set search_path = '' as $$
  delete from archive.sessions where token_hash = p_token_hash
$$;

-- ------------------------------------------------------------------ team

create function public.start_team_session(p_user uuid, p_token_hash text) returns boolean
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from archive.team where user_id = p_user) then return false; end if;
  delete from archive.team_sessions where expires_at <= now();
  insert into archive.team_sessions values (p_token_hash, p_user, now() + interval '12 hours');
  return true;
end $$;

create function public.team_session(p_token_hash text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('user', t.user_id, 'name', t.name, 'role', t.role)
  from archive.team_sessions s join archive.team t using (user_id)
  where s.token_hash = p_token_hash and s.expires_at > now()
$$;

create function public.end_team_session(p_token_hash text) returns void language sql set search_path = '' as $$
  delete from archive.team_sessions where token_hash = p_token_hash
$$;

-- Approval by hand is only offered when someone is there to do it.
create function public.has_admin() returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from archive.team where role = 'admin')
$$;

-- An admin has read the code in the club's messages and looked at the follower list.
create function public.decide_unlock(p_token_hash text, p_code_hash text, p_username text, p_approve boolean) returns text
language plpgsql set search_path = '' as $$
declare u archive.unlocks; admin uuid; v uuid;
begin
  select t.user_id into admin from archive.team_sessions s join archive.team t using (user_id)
  where s.token_hash = p_token_hash and s.expires_at > now() and t.role = 'admin';
  if admin is null then return 'forbidden'; end if;
  select * into u from archive.unlocks where code_hash = p_code_hash for update;
  if u.id is null then return 'unknown'; end if;
  if u.state in ('approved', 'claimed', 'rejected') then return 'used'; end if;
  if u.expires_at <= now() then return 'expired'; end if;
  if p_approve then
    -- One person approved twice by hand stays one person, so the device limit holds.
    select id into v from archive.viewers where instagram_id is null and lower(username) = lower(p_username) for update;
    if v is null then
      insert into archive.viewers (username) values (p_username) returning id into v;
    else
      update archive.viewers set follows = true, checked_at = now() where id = v;
    end if;
    update archive.unlocks set state = 'approved', viewer_id = v where id = u.id;
  else
    update archive.unlocks set state = 'rejected' where id = u.id;
  end if;
  insert into archive.audit (actor, action, detail)
  values (admin, case when p_approve then 'unlock approved' else 'unlock rejected' end, jsonb_build_object('username', p_username, 'unlock', u.id));
  return case when p_approve then 'approved' else 'rejected' end;
end $$;

create unique index one_hand_approved_viewer on archive.viewers (lower(username)) where instagram_id is null;

revoke execute on function archive.has_access(text) from public;
grant execute on function archive.has_access(text) to service_role;

do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
      'list_albums', 'album_photos', 'photo_source', 'cover_source', 'start_unlock', 'receive_code', 'settle_unlock', 'unlock_status',
      'claim_unlock', 'viewer_session', 'record_follow', 'end_session', 'start_team_session', 'team_session', 'end_team_session', 'has_admin', 'decide_unlock')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- Finding a person's photographs by their face.
--
-- Each face in an album's photographs is kept as 128 numbers that only mean something next to another face's.
-- No name goes with them. The face of the person searching is compared and forgotten: it is never stored.

create schema if not exists extensions;
grant usage on schema extensions to service_role;
create extension if not exists vector with schema extensions;

alter table archive.photos add column faces_read_at timestamptz;

create table archive.faces (
  id bigint generated always as identity primary key,
  photo_id uuid not null references archive.photos on delete cascade,
  face extensions.halfvec(128) not null
);
create index faces_by_photo on archive.faces (photo_id);

-- Only when someone searched, so that nobody can look up face after face.
create table archive.face_searches (
  viewer_id uuid not null references archive.viewers on delete cascade,
  at timestamptz not null default now()
);
create index face_searches_by_viewer on archive.face_searches (viewer_id, at);

do $$
declare t text;
begin
  foreach t in array array['faces', 'face_searches'] loop
    execute format('alter table archive.%I enable row level security', t);
    execute format('revoke all on archive.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on archive.%I to service_role', t);
  end loop;
end $$;

-- The photographs with a face like this one, in one album or in all of them, for a live session only.
-- "sure" is a close match. The rest are worth a look.
create function public.find_face(p_token_hash text, p_face real[], p_slug text) returns jsonb
language plpgsql set search_path = '' as $$
declare who uuid; wanted extensions.halfvec(128); found jsonb; unread int;
begin
  if not archive.has_access(p_token_hash) then return jsonb_build_object('state', 'locked'); end if;
  select viewer_id into who from archive.sessions where token_hash = p_token_hash;
  -- One at a time for each person, so that a burst can't slip past the limit.
  perform 1 from archive.viewers where id = who for update;
  if (select count(*) from archive.face_searches where viewer_id = who and at > now() - interval '1 day') >= 40 then
    return jsonb_build_object('state', 'enough');
  end if;
  insert into archive.face_searches (viewer_id) values (who);
  wanted := p_face::extensions.vector::extensions.halfvec(128);
  with close as (
    select f.photo_id, min(f.face operator(extensions.<=>) wanted) as far
    from archive.faces f group by f.photo_id having min(f.face operator(extensions.<=>) wanted) < 0.55
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'alt', p.alt, 'album', a.title, 'sure', c.far < 0.5) order by c.far), '[]') into found
  from (select * from close order by far limit 1000) c join archive.photos p on p.id = c.photo_id join archive.albums a on a.id = p.album_id
  where a.published and (p_slug is null or a.slug = p_slug);
  select count(*) into unread from archive.photos p join archive.albums a on a.id = p.album_id
  where a.published and (p_slug is null or a.slug = p_slug) and p.faces_read_at is null;
  return jsonb_build_object('state', 'done', 'photos', found, 'unread', unread);
end $$;

-- The next photographs of an album whose faces haven't been read yet.
create function public.unread_faces(p_token_hash text, p_slug text) returns jsonb language sql stable set search_path = '' as $$
  with waiting as (
    select p.id, p.position from archive.photos p join archive.albums a on a.id = p.album_id
    where a.slug = p_slug and p.faces_read_at is null and archive.team_user(p_token_hash) is not null
  )
  select jsonb_build_object('left', (select count(*) from waiting),
    'ids', coalesce((select jsonb_agg(id order by position, id) from (select * from waiting order by position, id limit 24) w), '[]'))
$$;

-- Replaces what is known of one photograph. An empty list means that nobody's face shows.
create function public.store_faces(p_token_hash text, p_id uuid, p_faces jsonb) returns boolean
language plpgsql set search_path = '' as $$
begin
  if archive.team_user(p_token_hash) is null or jsonb_array_length(p_faces) > 200 then return false; end if;
  update archive.photos set faces_read_at = now() where id = p_id;
  if not found then return false; end if;
  delete from archive.faces where photo_id = p_id;
  insert into archive.faces (photo_id, face) select p_id, f::text::extensions.halfvec(128) from jsonb_array_elements(p_faces) f;
  return true;
end $$;

-- For someone who asks to be left out of the search. Run by hand with one of their faces: it takes out every close match.
create function archive.forget_face(p_face bigint) returns int language plpgsql set search_path = '' as $$
declare gone int;
begin
  delete from archive.faces f using archive.faces one where one.id = p_face and (f.face operator(extensions.<=>) one.face) < 0.5;
  get diagnostics gone = row_count;
  return gone;
end $$;
revoke execute on function archive.forget_face(bigint) from public;

-- As before, and searches are forgotten after a day.
create or replace function public.tidy_up() returns void language sql security definer set search_path = '' as $$
  delete from archive.unlocks where expires_at < now() - interval '2 days';
  delete from archive.sessions where expires_at <= now();
  delete from archive.viewers v where v.checked_at < now() - interval '90 days'
    and not exists (select 1 from archive.sessions s where s.viewer_id = v.id);
  delete from archive.face_searches where at < now() - interval '1 day';
  update archive.audit set detail = detail - 'username' where at < now() - interval '1 year' and detail ? 'username';
$$;

do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('find_face', 'unread_faces', 'store_faces')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

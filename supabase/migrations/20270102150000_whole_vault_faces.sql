-- Face search for the whole vault, about 128,000 faces. Two things change.
--
-- Accuracy: all faces share an average face, which makes strangers look alike. It is now taken away before comparing.
-- Speed: comparing two faces in full takes this database 0.17 ms, or 20 seconds over the vault. Each face now also keeps
-- one bit a number. Counting the bits that differ is quick, and leaves a few hundred faces to compare in full.
set local statement_timeout = 0;

create table archive.face_middle (only_one boolean primary key default true check (only_one), face extensions.halfvec(512) not null);
alter table archive.face_middle enable row level security;
revoke all on archive.face_middle from public, anon, authenticated;
grant select on archive.face_middle to service_role;
-- Worked out once. Changing it later means doing every face again.
insert into archive.face_middle (face)
  select coalesce(extensions.avg(extensions.l2_normalize(face))::extensions.halfvec(512), array_fill(0, array[512])::real[]::extensions.vector::extensions.halfvec(512)) from archive.faces;

-- A face as the models describe it, without what all faces share.
create function archive.own_face(p_face extensions.halfvec) returns extensions.halfvec language plpgsql stable set search_path = '' as $$
declare middle extensions.halfvec(512);
begin
  select face into middle from archive.face_middle;
  return extensions.l2_normalize(extensions.l2_normalize(p_face) operator(extensions.-) middle);
end $$;
revoke execute on function archive.own_face(extensions.halfvec) from public;
grant execute on function archive.own_face(extensions.halfvec) to service_role;

alter table archive.faces alter column face type extensions.halfvec(512) using archive.own_face(face);
alter table archive.faces add column bits bit(512) generated always as (extensions.binary_quantize(face)::bit(512)) stored;

-- The closest faces in the vault, as distances. Under 208 differing bits keeps all but 1 in 2,500 of the matches used below.
create function archive.near_faces(p_face extensions.halfvec) returns table (photo_id uuid, face extensions.halfvec, far float8)
language plpgsql stable set search_path = '' as $$
declare outline bit(512) := extensions.binary_quantize(p_face)::bit(512);
begin
  return query
    with near as materialized (select f.photo_id, f.face from archive.faces f where (f.bits operator(extensions.<~>) outline) < 208)
    select n.photo_id, n.face::extensions.halfvec, n.face operator(extensions.<=>) p_face from near n;
end $$;
revoke execute on function archive.near_faces(extensions.halfvec) from public;
grant execute on function archive.near_faces(extensions.halfvec) to service_role;

-- Looks twice. The surest finds of the first look join the selfie for the second, which then knows the person from more sides.
create or replace function public.find_face(p_token_hash text, p_face real[], p_slug text) returns jsonb
language plpgsql set search_path = '' as $$
declare who uuid; wanted extensions.halfvec(512); found jsonb; unread int;
begin
  if not archive.has_access(p_token_hash) then return jsonb_build_object('state', 'locked'); end if;
  select viewer_id into who from archive.sessions where token_hash = p_token_hash;
  -- One at a time for each person, so that a burst can't slip past the limit.
  perform 1 from archive.viewers where id = who for update;
  if (select count(*) from archive.face_searches where viewer_id = who and at > now() - interval '1 day') >= 40 then
    return jsonb_build_object('state', 'enough');
  end if;
  insert into archive.face_searches (viewer_id) values (who);
  wanted := archive.own_face(p_face::extensions.vector::extensions.halfvec(512));

  with first as materialized (select n.photo_id, n.face, n.far from archive.near_faces(wanted) n where n.far < 0.57),
  best as (select f.face from first f where f.far < 0.5 order by f.far limit 8),
  more as (select extensions.l2_normalize(extensions.sum(b.face)) as face from (select face from best union all select wanted) b where exists (select 1 from best)),
  second as (select n.photo_id, n.far from more m cross join lateral archive.near_faces(m.face) n where n.far < 0.52),
  every as (
    select photo_id, far, far < 0.5 as sure from first
    union all select photo_id, far, far < 0.45 from second
  ), kept as (
    select p.id, p.alt, a.title, bool_or(e.sure) as sure, min(e.far) as far
    from every e join archive.photos p on p.id = e.photo_id join archive.albums a on a.id = p.album_id
    where a.published and (p_slug is null or a.slug = p_slug)
    group by p.id, p.alt, a.title order by bool_or(e.sure) desc, min(e.far) limit 3000
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'alt', alt, 'album', title, 'sure', sure) order by sure desc, far), '[]') into found from kept;

  select count(*) into unread from archive.photos p join archive.albums a on a.id = p.album_id
  where a.published and (p_slug is null or a.slug = p_slug) and p.faces_read_at is null;
  return jsonb_build_object('state', 'done', 'photos', found, 'unread', unread);
end $$;

create or replace function public.store_faces(p_token_hash text, p_id uuid, p_faces jsonb) returns boolean
language plpgsql set search_path = '' as $$
begin
  if archive.team_user(p_token_hash) is null or jsonb_array_length(p_faces) > 200 then return false; end if;
  update archive.photos set faces_read_at = now() where id = p_id;
  if not found then return false; end if;
  delete from archive.faces where photo_id = p_id;
  insert into archive.faces (photo_id, face) select p_id, archive.own_face(f::text::extensions.halfvec(512)) from jsonb_array_elements(p_faces) f;
  return true;
end $$;

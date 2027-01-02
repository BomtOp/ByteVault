-- A stronger face model, with 512 numbers a face. Numbers from two models can't be compared, so every face is read again.
delete from archive.faces;
update archive.photos set faces_read_at = null where faces_read_at is not null;
alter table archive.faces drop column face;
alter table archive.faces add column face extensions.halfvec(512) not null;

-- On 1,040 faces from two albums, "sure" took 1 pair in 1,000 of different people for the same person, and the widest limit under 1 in 100.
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
  wanted := p_face::extensions.vector::extensions.halfvec(512);
  with looked as (
    select p.id, p.alt, a.title, min(f.face operator(extensions.<=>) wanted) as far
    from archive.faces f join archive.photos p on p.id = f.photo_id join archive.albums a on a.id = p.album_id
    where a.published and (p_slug is null or a.slug = p_slug) group by p.id, p.alt, a.title
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'alt', alt, 'album', title, 'sure', far < 0.55) order by far), '[]') into found
  from (select * from looked where far < 0.62 order by far limit 1000) c;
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
  insert into archive.faces (photo_id, face) select p_id, f::text::extensions.halfvec(512) from jsonb_array_elements(p_faces) f;
  return true;
end $$;

create or replace function archive.forget_face(p_face bigint) returns int language plpgsql set search_path = '' as $$
declare gone int;
begin
  delete from archive.faces f using archive.faces one where one.id = p_face and (f.face operator(extensions.<=>) one.face) < 0.55;
  get diagnostics gone = row_count;
  return gone;
end $$;

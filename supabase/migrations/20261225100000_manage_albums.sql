-- What the team needs to look after albums. Every function checks the team session itself,
-- so a mistake on the site can't open a door. Members and admins may do all of this.

create function archive.team_user(p_token_hash text) returns uuid language sql stable set search_path = '' as $$
  select user_id from archive.team_sessions where token_hash = p_token_hash and expires_at > now()
$$;

create function public.team_albums(p_token_hash text) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'slug', a.slug, 'title', a.title, 'published', a.published, 'folder', a.drive_folder_id is not null, 'cover', a.cover_drive_id is not null,
    'photoCount', (select count(*) from archive.photos p where p.album_id = a.id),
    'previewCount', (select count(*) from archive.photos p where p.album_id = a.id and p.preview)
  ) order by a.position desc), '[]')
  from archive.albums a where archive.team_user(p_token_hash) is not null
$$;

-- The folder's id is left out: the page only needs to know that there is one.
create function public.team_album(p_token_hash text, p_slug text, p_from int) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('slug', a.slug, 'title', a.title, 'category', a.category, 'year', a.academic_year, 'date', a.event_date,
    'dateNote', a.date_note, 'summary', a.summary, 'published', a.published, 'folder', a.drive_folder_id is not null, 'cover', a.cover_drive_id is not null,
    'photoCount', (select count(*) from archive.photos p where p.album_id = a.id),
    'photos', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'preview', p.preview, 'cover', p.drive_id is not distinct from a.cover_drive_id) order by p.position, p.id)
      from (select * from archive.photos where album_id = a.id order by position, id limit 60 offset greatest(p_from, 0)) p), '[]'))
  from archive.albums a where a.slug = p_slug and archive.team_user(p_token_hash) is not null
$$;

create function public.team_photo_source(p_token_hash text, p_id uuid) returns text language sql stable set search_path = '' as $$
  select drive_id from archive.photos where id = p_id and archive.team_user(p_token_hash) is not null
$$;

create function public.team_folder(p_token_hash text, p_slug text) returns text language sql stable set search_path = '' as $$
  select drive_folder_id from archive.albums where slug = p_slug and archive.team_user(p_token_hash) is not null
$$;

-- A new album starts unpublished, at the front. Its address is fixed from then on, because people share it.
create function public.create_album(p_token_hash text, p_slug text, p_title text) returns text
language plpgsql set search_path = '' as $$
declare who uuid := archive.team_user(p_token_hash);
begin
  if who is null then return 'forbidden'; end if;
  perform pg_advisory_xact_lock(hashtext('archive.albums'));
  insert into archive.albums (slug, title, frame, position)
  select p_slug, p_title, lpad((1 + coalesce(max(position), 0) % 10)::text, 2, '0'), coalesce(max(position), 0) + 1 from archive.albums
  on conflict (slug) do nothing;
  if not found then return 'taken'; end if;
  insert into archive.audit (actor, action, detail) values (who, 'album created', jsonb_build_object('album', p_slug));
  return 'saved';
end $$;

-- A null folder leaves the folder as it was. A different folder empties the photo list, cover and all, and
-- takes the album off the site until the new photos are read.
create function public.save_album(p_token_hash text, p_slug text, p_title text, p_category text, p_year text, p_date date, p_date_note text, p_summary text, p_folder text)
returns text language plpgsql set search_path = '' as $$
declare who uuid := archive.team_user(p_token_hash); a archive.albums; moved boolean;
begin
  if who is null then return 'forbidden'; end if;
  select * into a from archive.albums where slug = p_slug for update;
  if a.id is null then return 'missing'; end if;
  moved := p_folder is not null and p_folder is distinct from a.drive_folder_id;
  update archive.albums set title = p_title, category = p_category, academic_year = p_year, event_date = p_date, date_note = p_date_note, summary = p_summary,
    drive_folder_id = coalesce(p_folder, drive_folder_id),
    cover_drive_id = case when moved then null else cover_drive_id end,
    published = published and not moved
  where id = a.id;
  if moved then delete from archive.photos where album_id = a.id; end if;
  insert into archive.audit (actor, action, detail) values (who, 'album saved', jsonb_build_object('album', p_slug, 'new folder', moved));
  return case when moved then 'moved' else 'saved' end;
end $$;

-- Replaces an album's photo list. Photos that stay keep their address and their preview mark.
create function public.store_photos(p_token_hash text, p_slug text, p_folder text, p_files text[]) returns jsonb
language plpgsql set search_path = '' as $$
declare who uuid := archive.team_user(p_token_hash); a uuid; gone int; fresh int;
begin
  -- The folder is named again in case someone changed it while Drive was being read.
  select id into a from archive.albums where slug = p_slug and drive_folder_id = p_folder and who is not null for update;
  -- An empty list is more likely a closed folder than an emptied one, so nothing is removed.
  if a is null or coalesce(cardinality(p_files), 0) = 0 then return null; end if;
  delete from archive.photos where album_id = a and drive_id <> all (p_files);
  get diagnostics gone = row_count;
  select count(*) into fresh from unnest(p_files) f where not exists (select 1 from archive.photos p where p.album_id = a and p.drive_id = f);
  insert into archive.photos (album_id, drive_id, position) select a, f.id, f.n from unnest(p_files) with ordinality f(id, n)
  on conflict (album_id, drive_id) do update set position = excluded.position;
  update archive.albums set cover_drive_id = null where id = a and cover_drive_id <> all (p_files);
  insert into archive.audit (actor, action, detail) values (who, 'photos read', jsonb_build_object('album', p_slug, 'added', fresh, 'removed', gone));
  return jsonb_build_object('total', cardinality(p_files), 'added', fresh, 'removed', gone);
end $$;

-- Covers and previews are the photographs anyone may see, so each change is written down.
create function public.mark_photo(p_token_hash text, p_id uuid, p_mark text, p_on boolean) returns boolean
language plpgsql set search_path = '' as $$
declare who uuid := archive.team_user(p_token_hash); p archive.photos;
begin
  select * into p from archive.photos where id = p_id and who is not null;
  if p.id is null or p_mark not in ('cover', 'preview') then return false; end if;
  if p_mark = 'preview' then
    update archive.photos set preview = p_on where id = p_id;
  else
    update archive.albums set cover_drive_id = case when p_on then p.drive_id end
    where id = p.album_id and (p_on or cover_drive_id = p.drive_id);
  end if;
  insert into archive.audit (actor, action, detail) values (who, p_mark || case when p_on then ' chosen' else ' removed' end, jsonb_build_object('photo', p_id));
  return true;
end $$;

create function public.publish_album(p_token_hash text, p_slug text, p_on boolean) returns text
language plpgsql set search_path = '' as $$
declare who uuid := archive.team_user(p_token_hash); a uuid;
begin
  if who is null then return 'forbidden'; end if;
  select id into a from archive.albums where slug = p_slug for update;
  if a is null then return 'missing'; end if;
  if p_on and not exists (select 1 from archive.photos where album_id = a) then return 'empty'; end if;
  update archive.albums set published = p_on where id = a;
  insert into archive.audit (actor, action, detail) values (who, case when p_on then 'album published' else 'album hidden' end, jsonb_build_object('album', p_slug));
  return 'saved';
end $$;

revoke execute on function archive.team_user(text) from public;
grant execute on function archive.team_user(text) to service_role;

do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
      'team_albums', 'team_album', 'team_photo_source', 'team_folder', 'create_album', 'save_album', 'store_photos', 'mark_photo', 'publish_album')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

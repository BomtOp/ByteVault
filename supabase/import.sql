-- Reads the photo lists of many albums at once from Google Drive. Run it by hand in Supabase's SQL editor.
-- For one album, use "Read photos from Drive" at /team/albums instead.
--
-- It uses Drive's public folder view, so it only works while a folder is open to
-- anyone with the link. The team page also reads closed ones.
-- Sub-folders are read too, after the folder's own photos. Videos and raw files are left out.

create extension if not exists http with schema extensions;

create or replace function archive.import_photos(p_slug text) returns int
language plpgsql set search_path = '' as $$
declare folder text; folders text[]; i int := 1; found int; a uuid; page extensions.http_response;
begin
  select id, drive_folder_id into a, folder from archive.albums where slug = p_slug;
  if folder is null then return 0; end if;
  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '50');
  create temp table listed (position int generated always as identity, id text primary key) on commit drop;
  folders := array[folder];
  while i <= cardinality(folders) loop
    -- Half a list would look like deleted photos, so any trouble stops the whole read.
    if cardinality(folders) > 50 then raise exception 'Too many sub-folders in %', p_slug; end if;
    page := extensions.http_get('https://drive.google.com/embeddedfolderview?id=' || folders[i]);
    if page.status <> 200 then raise exception 'Drive answered % for %', page.status, p_slug; end if;
    with files as materialized (
      -- One piece of the page per file. Postgres can't mix greedy and lazy matching in a single pattern.
      select substring(piece from '^[\w-]+') as id, substring(piece from 'flip-entry-title">([^<]*)<') as name,
        coalesce(substring(piece from 'href="([^"]*)"') like '%/folders/%', false) as is_folder
      from regexp_split_to_table(page.content, 'id="entry-') with ordinality as pieces(piece, n)
      where n > 1
    ), kept as (
      insert into pg_temp.listed (id)
        select id from files where not is_folder and name ~* '\.(jpe?g|png|heic)$' order by name, id
      on conflict do nothing
    )
    select folders || coalesce(array_agg(id order by name) filter (where is_folder and id <> all (folders)), '{}') into folders from files;
    i := i + 1;
  end loop;
  select count(*) into found from pg_temp.listed;
  -- An empty answer is more likely a closed folder than an emptied one, so nothing is removed.
  if found > 0 then
    insert into archive.photos (album_id, drive_id, position)
      select a, l.id, l.position from pg_temp.listed l
    on conflict (album_id, drive_id) do update set position = excluded.position;
    delete from archive.photos p where p.album_id = a and not exists (select 1 from pg_temp.listed l where l.id = p.drive_id);
  end if;
  drop table pg_temp.listed;
  return found;
end $$;
revoke execute on function archive.import_photos(text) from public;
revoke create on schema archive from public;

-- select slug, archive.import_photos(slug) from archive.albums order by position desc;

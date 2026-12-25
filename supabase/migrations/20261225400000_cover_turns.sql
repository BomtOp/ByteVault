-- The picture an album shows on a given turn: its chosen cover first, then its previews, round and round.
-- Everything here is already public. An album without a cover has none.
create function public.cover_turn(p_slug text, p_turn int) returns text language sql stable set search_path = '' as $$
  with shown as (
    select a.cover_drive_id as id, -1 as position from archive.albums a
    where a.slug = p_slug and a.published and a.cover_drive_id is not null
    union all
    select p.drive_id, p.position from archive.photos p join archive.albums a on a.id = p.album_id
    where a.slug = p_slug and a.published and a.cover_drive_id is not null and p.preview and p.drive_id <> a.cover_drive_id
  )
  select id from shown order by position, id limit 1 offset greatest(p_turn, 0) % greatest((select count(*) from shown), 1)
$$;

revoke execute on function public.cover_turn(text, int) from public, anon, authenticated;
grant execute on function public.cover_turn(text, int) to service_role;

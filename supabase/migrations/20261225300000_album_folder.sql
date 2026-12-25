-- An album's Drive folder, for someone whose follow has been checked. Anyone else gets nothing.
create function public.album_folder(p_slug text, p_token_hash text) returns text language sql stable set search_path = '' as $$
  select drive_folder_id from archive.albums where slug = p_slug and published and archive.has_access(p_token_hash)
$$;

revoke execute on function public.album_folder(text, text) from public, anon, authenticated;
grant execute on function public.album_folder(text, text) to service_role;

-- Keeps Instagram's access token alive, and lets people have their details deleted.

-- One row at most. The renewed token is encrypted by the site's server, which alone has the key.
create table archive.instagram_token (
  only_one boolean primary key default true check (only_one),
  -- A hash of the token in the site's settings. A new token there starts everything afresh.
  seed text not null,
  sealed text,
  expires_at timestamptz,
  renewed_at timestamptz,
  tried_at timestamptz not null default now()
);
alter table archive.instagram_token enable row level security;
revoke all on archive.instagram_token from public, anon, authenticated;
grant select, insert, update, delete on archive.instagram_token to service_role;

create function public.instagram_token(p_seed text) returns text language sql stable set search_path = '' as $$
  select sealed from archive.instagram_token where seed = p_seed and expires_at > now()
$$;

-- True when it is time to renew: a week after the last success, and at most once in 20 hours.
create function public.claim_token_renewal(p_seed text) returns boolean
language plpgsql set search_path = '' as $$
begin
  insert into archive.instagram_token as t (seed) values (p_seed)
  on conflict (only_one) do update set seed = excluded.seed, tried_at = now(),
    sealed = case when t.seed = excluded.seed then t.sealed end,
    expires_at = case when t.seed = excluded.seed then t.expires_at end,
    renewed_at = case when t.seed = excluded.seed then t.renewed_at end
  where t.seed <> excluded.seed
    or (t.tried_at < now() - interval '20 hours' and (t.renewed_at is null or t.renewed_at < now() - interval '7 days'));
  return found;
end $$;

create function public.store_instagram_token(p_seed text, p_sealed text, p_seconds int) returns void language sql set search_path = '' as $$
  update archive.instagram_token set sealed = p_sealed, expires_at = now() + make_interval(secs => p_seconds), renewed_at = now() where seed = p_seed
$$;

-- The audit log can't be edited by the site. These three run with the owner's rights so that they can
-- take a username out of it, and do nothing else to it.
create function archive.forget(p_username text) returns int
language plpgsql security definer set search_path = '' as $$
declare gone int;
begin
  delete from archive.viewers where lower(username) = lower(p_username);
  get diagnostics gone = row_count;
  update archive.audit set detail = detail - 'username' where lower(detail ->> 'username') = lower(p_username);
  return gone;
end $$;

-- Someone deletes their own details, on a device that is unlocked.
create function public.forget_me(p_token_hash text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare name text;
begin
  select v.username into name from archive.sessions s join archive.viewers v on v.id = s.viewer_id where s.token_hash = p_token_hash and s.expires_at > now();
  if name is null then return false; end if;
  perform archive.forget(name);
  return true;
end $$;

-- An admin does it for someone who asked.
create function public.forget_person(p_token_hash text, p_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare admin uuid; gone int;
begin
  select t.user_id into admin from archive.team_sessions s join archive.team t using (user_id)
  where s.token_hash = p_token_hash and s.expires_at > now() and t.role = 'admin';
  if admin is null then return 'forbidden'; end if;
  gone := archive.forget(p_username);
  -- Who was deleted is left out on purpose.
  insert into archive.audit (actor, action) values (admin, 'person deleted');
  return case when gone > 0 then 'deleted' else 'unknown' end;
end $$;

-- Runs daily. The times here are promised on the privacy page.
create function public.tidy_up() returns void language sql security definer set search_path = '' as $$
  delete from archive.unlocks where expires_at < now() - interval '2 days';
  delete from archive.sessions where expires_at <= now();
  delete from archive.viewers v where v.checked_at < now() - interval '90 days'
    and not exists (select 1 from archive.sessions s where s.viewer_id = v.id);
  update archive.audit set detail = detail - 'username' where at < now() - interval '1 year' and detail ? 'username';
$$;

revoke execute on function archive.forget(text) from public;

do $$
declare f regprocedure;
begin
  for f in
    select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
      'instagram_token', 'claim_token_renewal', 'store_instagram_token', 'forget_me', 'forget_person', 'tidy_up')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

-- The newsletter: issues, and the page pictures uploaded for each. The pictures themselves are in the private
-- storage bucket "newsletter", under the id of the upload they came with. Only the site's server can read them.
create table archive.issues (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,60}$'),
  name text not null check (char_length(name) between 1 and 60),
  edition text check (char_length(edition) <= 60),
  label text check (char_length(label) <= 60),
  summary text check (char_length(summary) <= 400),
  chapters jsonb not null default '[]' check (jsonb_typeof(chapters) = 'array'),
  position int not null,
  published boolean not null default false,
  live uuid,
  created_at timestamptz not null default now()
);

-- One upload of a whole issue. A new one replaces the old one in a single step, once all its pictures are there.
create table archive.issue_files (
  id uuid primary key default gen_random_uuid(),
  issue_id uuid not null references archive.issues on delete cascade,
  width int not null check (width between 1 and 10000),
  height int not null check (height between 1 and 10000),
  pages jsonb not null check (jsonb_array_length(pages) between 1 and 400),
  ready boolean not null default false,
  created_at timestamptz not null default now()
);
alter table archive.issues add foreign key (live) references archive.issue_files on delete set null;
create index on archive.issue_files (issue_id);
alter table archive.issues enable row level security;
alter table archive.issue_files enable row level security;
grant select, insert, update, delete on archive.issues, archive.issue_files to service_role;

do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('newsletter', 'newsletter', false, 5242880, array['image/webp', 'image/jpeg']) on conflict (id) do nothing;
  end if;
end $$;

-- ---- what visitors see ----

create function public.list_issues() returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', i.slug, 'name', i.name, 'edition', i.edition, 'label', i.label, 'summary', i.summary,
    'chapters', i.chapters, 'version', f.id, 'width', f.width, 'height', f.height,
    'titles', (select jsonb_agg(p.value -> 'title' order by p.ordinality) from jsonb_array_elements(f.pages) with ordinality p)
  ) order by i.position desc), '[]')
  from archive.issues i join archive.issue_files f on f.id = i.live where i.published
$$;

create function public.issue_text(p_version uuid) returns jsonb language sql stable set search_path = '' as $$
  select (select jsonb_agg(p.value -> 'text' order by p.ordinality) from jsonb_array_elements(f.pages) with ordinality p)
  from archive.issues i join archive.issue_files f on f.id = i.live where i.published and f.id = p_version
$$;

create function public.issue_open(p_version uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select from archive.issues where published and live = p_version)
$$;

-- ---- what the team does; every function checks the team session itself ----

create function public.team_issues(p_token_hash text) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', i.slug, 'name', i.name, 'edition', i.edition, 'label', i.label, 'summary', i.summary,
    'chapters', i.chapters, 'published', i.published,
    'files', coalesce((select jsonb_agg(jsonb_build_object('id', f.id, 'pages', jsonb_array_length(f.pages), 'at', f.created_at, 'live', f.id is not distinct from i.live) order by f.created_at desc)
      from archive.issue_files f where f.issue_id = i.id and f.ready), '[]')
  ) order by i.position desc), '[]')
  from archive.issues i where archive.team_user(p_token_hash) is not null
$$;

create function public.create_issue(p_token_hash text, p_slug text, p_name text, p_label text) returns text
language plpgsql set search_path = '' as $$
declare who uuid := archive.team_user(p_token_hash);
begin
  if who is null then return 'forbidden'; end if;
  perform pg_advisory_xact_lock(hashtext('archive.issues'));
  insert into archive.issues (slug, name, label, position)
  select p_slug, p_name, p_label, coalesce(max(position), 0) + 1 from archive.issues on conflict (slug) do nothing;
  if not found then return 'taken'; end if;
  insert into archive.audit (actor, action, detail) values (who, 'issue created', jsonb_build_object('issue', p_slug));
  return 'saved';
end $$;

create function public.save_issue(p_token_hash text, p_slug text, p_name text, p_edition text, p_label text, p_summary text, p_chapters jsonb) returns text
language plpgsql set search_path = '' as $$
declare who uuid := archive.team_user(p_token_hash);
begin
  if who is null then return 'forbidden'; end if;
  update archive.issues set name = p_name, edition = p_edition, label = p_label, summary = p_summary, chapters = p_chapters where slug = p_slug;
  if not found then return 'missing'; end if;
  insert into archive.audit (actor, action, detail) values (who, 'issue saved', jsonb_build_object('issue', p_slug));
  return 'saved';
end $$;

create function public.start_issue_files(p_token_hash text, p_slug text, p_width int, p_height int, p_pages jsonb) returns uuid
language sql set search_path = '' as $$
  insert into archive.issue_files (issue_id, width, height, pages)
  select id, p_width, p_height, p_pages from archive.issues where slug = p_slug and archive.team_user(p_token_hash) is not null
  returning id
$$;

-- How many pages an upload should have. Null for a stranger, and for an upload of another issue.
create function public.issue_files_pages(p_token_hash text, p_slug text, p_file uuid) returns int language sql stable set search_path = '' as $$
  select jsonb_array_length(f.pages) from archive.issue_files f join archive.issues i on i.id = f.issue_id
  where f.id = p_file and i.slug = p_slug and archive.team_user(p_token_hash) is not null
$$;

-- Puts an upload on the site, new or earlier. The one it replaces is kept; older ones are forgotten, and their
-- ids come back so that the site can delete their pictures.
create function public.use_issue_files(p_token_hash text, p_slug text, p_file uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare who uuid := archive.team_user(p_token_hash); i archive.issues; spare uuid; gone jsonb;
begin
  if who is null then return null; end if;
  select * into i from archive.issues where slug = p_slug for update;
  update archive.issue_files set ready = true where id = p_file and issue_id = i.id;
  if not found then return null; end if;
  spare := case when i.live is distinct from p_file then i.live
    else (select id from archive.issue_files where issue_id = i.id and ready and id <> p_file order by created_at desc limit 1) end;
  update archive.issues set live = p_file where id = i.id;
  -- An unfinished upload may still be running, so it gets a day.
  with old as (delete from archive.issue_files where issue_id = i.id and id <> p_file and id is distinct from spare
    and (ready or created_at < now() - interval '1 day') returning id)
  select coalesce(jsonb_agg(id), '[]') into gone from old;
  insert into archive.audit (actor, action, detail) values (who, 'issue pages changed', jsonb_build_object('issue', p_slug, 'file', p_file));
  return gone;
end $$;

create function public.publish_issue(p_token_hash text, p_slug text, p_on boolean) returns text
language plpgsql set search_path = '' as $$
declare who uuid := archive.team_user(p_token_hash); i archive.issues;
begin
  if who is null then return 'forbidden'; end if;
  select * into i from archive.issues where slug = p_slug for update;
  if i.id is null then return 'missing'; end if;
  if p_on and i.live is null then return 'empty'; end if;
  update archive.issues set published = p_on where id = i.id;
  insert into archive.audit (actor, action, detail) values (who, case when p_on then 'issue published' else 'issue hidden' end, jsonb_build_object('issue', p_slug));
  return 'saved';
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('list_issues', 'issue_text', 'issue_open', 'team_issues', 'create_issue', 'save_issue', 'start_issue_files', 'issue_files_pages', 'use_issue_files', 'publish_issue')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

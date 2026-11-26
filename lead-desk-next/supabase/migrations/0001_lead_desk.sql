-- sapAIn Lead Desk: database for Supabase.
-- Run once in the Supabase SQL editor (or with `supabase db push`).
--
-- Two tables:
--   members  who is on the team, their role (admin or counsellor) and which counsellor they are
--   docs     everything the Lead Desk stores, one row per document:
--            leads, config (settings), reports (daily reports), profiles (chosen names),
--            admin (secret codes), intake (email intake state), requests (join requests)
-- Row-level security decides who can read and change what.

-- ============ tables ============

create table if not exists public.members (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  email         text not null,
  display_name  text,
  role          text not null default 'counsellor' check (role in ('admin', 'counsellor')),
  counsellor_id text,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists public.docs (
  collection  text not null check (collection in ('leads','config','reports','profiles','admin','intake','requests')),
  id          text not null check (length(id) between 1 and 200),
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  primary key (collection, id)
);

create index if not exists docs_collection_idx on public.docs (collection);

-- ============ helpers ============

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and active);
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and active and role = 'admin');
$$;

-- Who may write a document. Counsellors work on leads and reports and set their own name.
create or replace function public.can_write_doc(c text, i text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when not public.is_member() then false
    when c in ('leads', 'reports') then true
    when c in ('profiles', 'requests') then i = auth.uid()::text or public.is_admin()
    else public.is_admin()            -- config, admin, intake
  end;
$$;

create or replace function public.docs_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

drop trigger if exists docs_touch on public.docs;
create trigger docs_touch before insert or update on public.docs
  for each row execute function public.docs_touch();

-- The very first person to sign in becomes the admin. After that it does nothing.
create or replace function public.claim_first_admin() returns boolean
language plpgsql security definer set search_path = public as $$
declare
  uemail text;
begin
  if auth.uid() is null then return false; end if;
  perform pg_advisory_xact_lock(4242);
  if exists (select 1 from public.members) then return false; end if;
  select email into uemail from auth.users where id = auth.uid();
  insert into public.members (user_id, email, role) values (auth.uid(), coalesce(uemail, ''), 'admin');
  return true;
end;
$$;

revoke all on function public.claim_first_admin() from public;
grant execute on function public.claim_first_admin() to authenticated;

-- ============ row-level security ============

alter table public.members enable row level security;
alter table public.docs    enable row level security;

-- Members: the team can see the team. Changes go through the server (invites, roles).
drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated
  using (public.is_member() or user_id = auth.uid());

-- Docs: read
drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated
  using (
    public.is_member() and (
      collection in ('leads', 'config', 'reports', 'profiles')
      or public.is_admin()
      or (collection = 'requests' and id = auth.uid()::text)
    )
  );

-- Docs: write
drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated
  with check (public.can_write_doc(collection, id));

drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated
  using (public.can_write_doc(collection, id))
  with check (public.can_write_doc(collection, id));

-- Docs: delete (only admins delete leads; anyone can withdraw their own join request)
drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated
  using (public.is_admin() or (collection = 'requests' and id = auth.uid()::text));

grant select on public.members to authenticated;
grant select, insert, update, delete on public.docs to authenticated;

-- ============ live updates ============
-- Send changes to everyone's screen. Deletes carry the full old row so the app knows what went.
alter table public.docs replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'docs') then
    alter publication supabase_realtime add table public.docs;
  end if;
end $$;

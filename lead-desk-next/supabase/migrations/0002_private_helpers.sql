-- Moves the access-check helpers out of the public API, so nobody can call them directly.
-- Only claim_first_admin stays callable, and only by signed-in people.

create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and active);
$$;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and active and role = 'admin');
$$;

create or replace function private.can_write_doc(c text, i text) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when not private.is_member() then false
    when c in ('leads', 'reports') then true
    when c in ('profiles', 'requests') then i = auth.uid()::text or private.is_admin()
    else private.is_admin()
  end;
$$;

revoke all on function private.is_member(), private.is_admin(), private.can_write_doc(text, text) from public, anon;
grant execute on function private.is_member(), private.is_admin(), private.can_write_doc(text, text) to authenticated;

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated
  using (private.is_member() or user_id = auth.uid());

drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated
  using (
    private.is_member() and (
      collection in ('leads', 'config', 'reports', 'profiles')
      or private.is_admin()
      or (collection = 'requests' and id = auth.uid()::text)
    )
  );

drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated
  with check (private.can_write_doc(collection, id));

drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated
  using (private.can_write_doc(collection, id))
  with check (private.can_write_doc(collection, id));

drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated
  using (private.is_admin() or (collection = 'requests' and id = auth.uid()::text));

drop function if exists public.can_write_doc(text, text);
drop function if exists public.is_admin();
drop function if exists public.is_member();

create or replace function public.docs_touch() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

revoke all on function public.claim_first_admin() from public, anon;
grant execute on function public.claim_first_admin() to authenticated;

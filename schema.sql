-- CarAid Team Directory: signed-in team members can view; owner/admin can edit.
-- Members need a Supabase account to create or edit their own profile.
-- Only signed-in members can view profiles. Only the profile owner and CarAid admin can edit/delete.

create table if not exists public.team_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete set null,
  name text not null check (char_length(name) between 1 and 70),
  role text not null check (char_length(role) between 1 and 60),
  phone text not null default '',
  contact_email text not null default '',
  website text not null default '',
  bio text not null check (char_length(bio) between 1 and 300),
  avatar_path text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Migrate the existing open-directory table without deleting its profile rows.
alter table public.team_profiles drop constraint if exists team_profiles_id_fkey;
alter table public.team_profiles add column if not exists owner_id uuid references auth.users (id) on delete set null;
alter table public.team_profiles alter column id set default gen_random_uuid();
update public.team_profiles p
set owner_id = p.id
where p.owner_id is null
  and exists (select 1 from auth.users u where u.id = p.id);
create unique index if not exists team_profiles_one_profile_per_owner
  on public.team_profiles (owner_id) where owner_id is not null;

create table if not exists public.caraid_admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.team_profiles enable row level security;
alter table public.caraid_admins enable row level security;
revoke all on public.caraid_admins from anon, authenticated;

create or replace function public.is_caraid_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.caraid_admins a
    where a.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_caraid_admin() from public;
grant execute on function public.is_caraid_admin() to authenticated;

-- Remove prior open-write and member/admin policies before installing the correct rules.
drop policy if exists "Anyone can view team profiles" on public.team_profiles;
drop policy if exists "Signed-in members can view team profiles" on public.team_profiles;
drop policy if exists "Invited members can create their own profile" on public.team_profiles;
drop policy if exists "Members update their own or admins update any profile" on public.team_profiles;
drop policy if exists "Members delete their own or admins delete any profile" on public.team_profiles;
drop policy if exists "Anyone can create team profiles" on public.team_profiles;
drop policy if exists "Anyone can edit team profiles" on public.team_profiles;
drop policy if exists "Anyone can delete team profiles" on public.team_profiles;
drop policy if exists "Members create their own profile and admins can create profiles" on public.team_profiles;
drop policy if exists "Owners and admins update team profiles" on public.team_profiles;
drop policy if exists "Owners and admins delete team profiles" on public.team_profiles;

create policy "Signed-in members can view team profiles"
  on public.team_profiles for select to authenticated using (true);

create policy "Members create their own profile and admins can create profiles"
  on public.team_profiles for insert to authenticated
  with check ((select auth.uid()) = owner_id or (select public.is_caraid_admin()));

create policy "Owners and admins update team profiles"
  on public.team_profiles for update to authenticated
  using ((select auth.uid()) = owner_id or (select public.is_caraid_admin()))
  with check ((select auth.uid()) = owner_id or (select public.is_caraid_admin()));

create policy "Owners and admins delete team profiles"
  on public.team_profiles for delete to authenticated
  using ((select auth.uid()) = owner_id or (select public.is_caraid_admin()));

grant select on public.team_profiles to authenticated;
revoke select on public.team_profiles from anon;
grant insert, update, delete on public.team_profiles to authenticated;
revoke insert, update, delete on public.team_profiles from anon;

-- Keep portraits private; signed-in users can view them, but only owner/admin can change them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('team-avatars', 'team-avatars', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can view team portraits" on storage.objects;
drop policy if exists "Signed-in members can view team portraits" on storage.objects;
drop policy if exists "Members upload own portrait or admin uploads any" on storage.objects;
drop policy if exists "Members replace own portrait or admin replaces any" on storage.objects;
drop policy if exists "Members delete own portrait or admin deletes any" on storage.objects;
drop policy if exists "Anyone can manage team portraits" on storage.objects;
drop policy if exists "Owners and admins upload team portraits" on storage.objects;
drop policy if exists "Owners and admins replace team portraits" on storage.objects;
drop policy if exists "Owners and admins delete team portraits" on storage.objects;

create policy "Signed-in members can view team portraits"
  on storage.objects for select to authenticated
  using (bucket_id = 'team-avatars');

create policy "Owners and admins upload team portraits"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'team-avatars'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_caraid_admin()))
  );

create policy "Owners and admins replace team portraits"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'team-avatars'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_caraid_admin()))
  )
  with check (
    bucket_id = 'team-avatars'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_caraid_admin()))
  );

create policy "Owners and admins delete team portraits"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'team-avatars'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_caraid_admin()))
  );

grant select on storage.objects to authenticated;
revoke select on storage.objects from anon;
grant insert, update, delete on storage.objects to authenticated;
revoke insert, update, delete on storage.objects from anon;

-- Make new/changed columns visible to Supabase's REST API immediately.
notify pgrst, 'reload schema';

-- After creating your admin's Supabase Auth user, promote it by running this
-- statement with the same email address in place of 'your-admin@email.com':
-- insert into public.caraid_admins (user_id)
-- select id from auth.users where lower(email) = lower('your-admin@email.com')
-- on conflict (user_id) do nothing;

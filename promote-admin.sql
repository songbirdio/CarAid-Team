-- Run schema.sql first, then replace YOUR_ADMIN_EMAIL with your Supabase account email.
-- This grants CarAid admin permissions to that account.
do $$
declare
  target_user_id uuid;
begin
  select id into target_user_id
  from auth.users
  where lower(email) = lower('caraid.inctrust@gmail.com');

  if target_user_id is null then
    raise exception 'No Supabase Auth account found for YOUR_ADMIN_EMAIL. Create that account first, then run this file again.';
  end if;

  insert into public.caraid_admins (user_id)
  values (target_user_id)
  on conflict (user_id) do nothing;
end;
$$;

select exists (
  select 1
  from public.caraid_admins a
  join auth.users u on u.id = a.user_id
  where lower(u.email) = lower('caraid.inctrust@gmail.com')
) as admin_access_enabled;
create function public.admin_reservations(p_drop_id uuid)
returns table (email text, reserved_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select u.email::text, r.created_at
  from public.reservations r
  join auth.users u on u.id = r.user_id
  where r.drop_id = p_drop_id and public.is_admin()
  order by r.created_at;
$$;

revoke execute on function public.admin_reservations(uuid) from public, anon, authenticated;
grant execute on function public.admin_reservations(uuid) to authenticated;

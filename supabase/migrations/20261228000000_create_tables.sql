begin;

-- Tables
create table public.drops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  opens_at timestamptz not null,
  stock integer not null,
  reserved integer not null default 0,
  constraint reserved_within_stock check (reserved between 0 and stock)
);

create table public.reservations (
  id uuid primary key default gen_random_uuid(),
  drop_id uuid not null references public.drops (id),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint one_per_person unique (drop_id, user_id)
);
create index reservations_user_id_idx on public.reservations (user_id);

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Lock every table, then open only what is needed
alter table public.drops enable row level security;
alter table public.reservations enable row level security;
alter table public.admins enable row level security;

revoke all on public.drops, public.reservations, public.admins from anon, authenticated;
grant select on public.drops to anon, authenticated;
grant insert (name, opens_at, stock), update (name, opens_at, stock) on public.drops to authenticated;
grant select on public.reservations to authenticated;

-- Is the logged-in user an admin?
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- Who can see and change which rows
create policy "Anyone can see drops" on public.drops
  for select to anon, authenticated using (true);
create policy "Admins can add drops" on public.drops
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins can edit drops" on public.drops
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "See own reservations, admins see all" on public.reservations
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

-- The only way to reserve a bottle
create function public.reserve(p_drop_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_opens_at timestamptz;
  v_reservation_id uuid;
begin
  if v_user_id is null then
    raise exception 'not_logged_in';
  end if;

  -- Locks the drop, so two people cannot take the last bottle
  update public.drops
  set reserved = reserved + 1
  where id = p_drop_id and opens_at <= now() and reserved < stock;

  if not found then
    select opens_at into v_opens_at from public.drops where id = p_drop_id;
    if v_opens_at is null then
      raise exception 'drop_not_found';
    elsif v_opens_at > now() then
      raise exception 'not_open_yet';
    else
      raise exception 'sold_out';
    end if;
  end if;

  insert into public.reservations (drop_id, user_id)
  values (p_drop_id, v_user_id)
  returning id into v_reservation_id;

  return v_reservation_id;
exception
  -- Also undoes the +1 above
  when unique_violation then
    raise exception 'already_reserved';
end;
$$;

revoke execute on function public.is_admin(), public.reserve(uuid) from public, anon, authenticated;
grant execute on function public.is_admin(), public.reserve(uuid) to authenticated;

commit;

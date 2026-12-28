create or replace function public.reserve(p_drop_id uuid)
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
    -- Someone who already has a bottle should not be told "sold out"
    if exists (
      select 1 from public.reservations
      where drop_id = p_drop_id and user_id = v_user_id
    ) then
      raise exception 'already_reserved';
    end if;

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

create or replace function public.get_profile_live_room(p_user_id uuid)
returns table(room_id uuid, is_live boolean)
language plpgsql
stable
security definer
set search_path = public, private, pg_temp
as $function$
declare
  v_room_id uuid;
begin
  if auth.uid() is null or p_user_id is null then
    return;
  end if;
  if p_user_id <> auth.uid() and private.is_user_stealth(p_user_id) then
    return;
  end if;

  select rm.room_id into v_room_id
    from public.room_members rm
    join public.rooms r on r.id = rm.room_id
   where rm.user_id = p_user_id
     and rm.last_seen_at >= now() - interval '3 minutes'
     and r.status = 'active'
   order by rm.last_seen_at desc
   limit 1;

  if v_room_id is not null then
    return query select v_room_id, true;
    return;
  end if;

  select r.id into v_room_id
    from public.rooms r
   where r.owner_id = p_user_id
     and r.status = 'active'
   order by r.created_at desc
   limit 1;

  if v_room_id is not null then
    return query select v_room_id, false;
  end if;
end;
$function$;

revoke all on function public.get_profile_live_room(uuid) from public;
revoke all on function public.get_profile_live_room(uuid) from anon;
grant execute on function public.get_profile_live_room(uuid) to authenticated;

create or replace function public.get_my_recharge_agency_agents(p_agency_id uuid)
returns table(
  id uuid,
  user_id uuid,
  agent_number text,
  display_name text,
  contact_phone text,
  status text,
  available_coins bigint,
  commission_balance_coins bigint,
  profile_name text,
  profile_avatar text,
  profile_uid bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $function$
  select ra.id, ra.user_id, ra.agent_number, ra.display_name, ra.contact_phone,
         ra.status, ra.available_coins, ra.commission_balance_coins,
         coalesce(p.display_name, p.name), coalesce(p.avatar_url, p.avatar), p.uid
    from public.recharge_agents ra
    join public.recharge_agencies ag on ag.id = ra.agency_id
    left join public.profiles p on p.id = ra.user_id
   where ag.id = p_agency_id
     and ag.owner_id = auth.uid()
   order by ra.created_at asc, ra.id asc;
$function$;

revoke all on function public.get_my_recharge_agency_agents(uuid) from public;
revoke all on function public.get_my_recharge_agency_agents(uuid) from anon;
grant execute on function public.get_my_recharge_agency_agents(uuid) to authenticated;

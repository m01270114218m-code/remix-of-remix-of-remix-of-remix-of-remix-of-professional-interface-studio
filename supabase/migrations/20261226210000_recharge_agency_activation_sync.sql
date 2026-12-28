create or replace function public.admin_set_recharge_agency_status(
  p_agency_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_agency public.recharge_agencies%rowtype;
  v_linked integer := 0;
  v_auto_linked integer := 0;
begin
  if not public.is_app_admin() then
    raise exception 'غير مصرح بتعديل حالة وكالة الشحن';
  end if;
  if p_status not in ('active', 'pending', 'suspended') then
    raise exception 'حالة وكالة الشحن غير صحيحة';
  end if;
  select * into v_agency from public.recharge_agencies where id = p_agency_id for update;
  if not found then raise exception 'وكالة الشحن غير موجودة'; end if;

  update public.recharge_agencies set status = p_status, updated_at = now() where id = p_agency_id;

  if p_status = 'active' and v_agency.owner_id is not null then
    with candidates as (
      select ra.id as agent_id
      from public.recharge_agents ra
      where ra.user_id = v_agency.owner_id
        and ra.agency_id is null
        and lower(btrim(ra.display_name)) = lower(btrim(v_agency.name))
        and (select count(*) from public.recharge_agencies ag
             where ag.owner_id = v_agency.owner_id
               and lower(btrim(ag.name)) = lower(btrim(v_agency.name))) = 1
    )
    update public.recharge_agents ra
       set agency_id = p_agency_id, updated_at = now()
      from candidates c where ra.id = c.agent_id;
    get diagnostics v_auto_linked = row_count;
  end if;

  update public.recharge_agents
     set status = case when p_status = 'active' then 'active'
                       when p_status = 'pending' then 'pending'
                       else 'suspended' end,
         can_recharge = (p_status = 'active'),
         updated_at = now()
   where agency_id = p_agency_id;
  get diagnostics v_linked = row_count;

  if p_status = 'active' then
    insert into public.user_roles (user_id, role)
    select ra.user_id, 'recharge_agent'
      from public.recharge_agents ra
     where ra.agency_id = p_agency_id
    on conflict (user_id, role) do nothing;
  end if;

  return jsonb_build_object('ok', true, 'agency_id', p_agency_id, 'status', p_status,
                            'linked_agents', v_linked, 'auto_linked_agents', v_auto_linked);
end;
$$;
revoke all on function public.admin_set_recharge_agency_status(uuid, text) from public;
grant execute on function public.admin_set_recharge_agency_status(uuid, text) to authenticated;

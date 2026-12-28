create or replace function public.admin_fund_agent(_user_id uuid, _coins bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_agent public.recharge_agents%rowtype;
  v_balance bigint;
begin
  if auth.uid() is null or not public.is_app_admin() then
    raise exception 'غير مصرح بإضافة رصيد لوكيل الشحن';
  end if;
  if _user_id is null then
    raise exception 'حساب وكيل الشحن غير محدد';
  end if;
  if _coins is null or _coins <= 0 then
    raise exception 'كمية العملات يجب أن تكون أكبر من صفر';
  end if;

  select * into v_agent
    from public.recharge_agents
   where user_id = _user_id
   for update;

  if not found then
    raise exception 'وكيل الشحن غير موجود';
  end if;

  update public.recharge_agents
     set available_coins = coalesce(available_coins, 0) + _coins,
         updated_at = clock_timestamp()
   where id = v_agent.id
   returning available_coins into v_balance;

  return jsonb_build_object(
    'ok', true,
    'agent_id', v_agent.id,
    'user_id', _user_id,
    'funded_coins', _coins,
    'available_coins', v_balance
  );
end;
$function$;

revoke all on function public.admin_fund_agent(uuid, bigint) from anon, public;
grant execute on function public.admin_fund_agent(uuid, bigint) to authenticated;

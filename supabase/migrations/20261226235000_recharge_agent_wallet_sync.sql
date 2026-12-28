create or replace function public.agent_recharge_user(p_target_uid text, p_coins bigint)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_agent public.recharge_agents%rowtype;
  v_target uuid;
  v_today bigint;
  v_month bigint;
  v_commission bigint;
  v_agency_commission bigint := 0;
  v_agent_percent numeric(7,3) := 0;
  v_agency_percent numeric(7,3) := 0;
  v_agency public.recharge_agencies%rowtype;
  v_policy public.finance_policy_versions%rowtype;
  v_tx uuid;
  v_ref text;
  v_target_balance bigint;
begin
  if v_actor is null or not public.has_role(v_actor, 'recharge_agent') then
    raise exception 'وكيل الشحن غير مفعل';
  end if;
  if p_coins is null or p_coins <= 0 then raise exception 'كمية الشحن غير صحيحة'; end if;

  select * into v_agent
  from public.recharge_agents
  where user_id = v_actor and status = 'active' and can_recharge
  for update;
  if v_agent.id is null then raise exception 'حساب وكيل الشحن غير نشط'; end if;

  select id into v_target
  from public.profiles
  where uid::text = p_target_uid or public_id = p_target_uid or special_id = p_target_uid
  limit 1;
  if v_target is null or v_target = v_actor then raise exception 'المستخدم غير موجود'; end if;

  if exists (
    select 1 from public.user_recharge_assignments
    where user_id = v_target and agent_id <> v_agent.id
  ) then
    raise exception 'هذا المستخدم مرتبط بوكيل شحن آخر';
  end if;

  select coalesce(sum(coins), 0) into v_today
  from public.recharge_agent_transactions
  where agent_id = v_agent.id and created_at >= date_trunc('day', now());
  select coalesce(sum(coins), 0) into v_month
  from public.recharge_agent_transactions
  where agent_id = v_agent.id and created_at >= date_trunc('month', now());

  if v_agent.daily_limit_coins > 0 and v_today + p_coins > v_agent.daily_limit_coins then
    raise exception 'تم تجاوز حد الشحن اليومي';
  end if;
  if v_agent.monthly_limit_coins > 0 and v_month + p_coins > v_agent.monthly_limit_coins then
    raise exception 'تم تجاوز حد الشحن الشهري';
  end if;
  if v_agent.available_coins < p_coins then raise exception 'رصيد الشحن المتاح للوكيل غير كافٍ'; end if;

  select * into v_policy
  from public.finance_policy_versions
  where effective_at <= now()
  order by effective_at desc, created_at desc
  limit 1;

  v_agent_percent := case when v_agent.commission_percent > 0
    then v_agent.commission_percent else coalesce(v_policy.recharge_agent_share_percent, 0) end;

  if v_agent.agency_id is not null then
    select * into v_agency
    from public.recharge_agencies
    where id = v_agent.agency_id and status = 'active';
    if v_agency.id is null then raise exception 'وكالة الشحن المرتبطة غير نشطة'; end if;
    v_agency_percent := case when v_agency.commission_percent > 0
      then v_agency.commission_percent else coalesce(v_policy.recharge_agency_share_percent, 0) end;
  end if;

  v_agent_percent := least(100, greatest(0, v_agent_percent));
  v_agency_percent := least(greatest(0, 100 - v_agent_percent), greatest(0, v_agency_percent));
  v_commission := floor(p_coins * v_agent_percent / 100.0)::bigint;
  v_agency_commission := floor(p_coins * v_agency_percent / 100.0)::bigint;

  update public.recharge_agents
  set available_coins = available_coins - p_coins,
      commission_balance_coins = commission_balance_coins + v_commission,
      updated_at = now()
  where id = v_agent.id;

  if v_agent.agency_id is not null then
    update public.recharge_agencies
    set commission_balance_coins = commission_balance_coins + v_agency_commission,
        updated_at = now()
    where id = v_agent.agency_id;
  end if;

  update public.profiles
  set coins = coins + p_coins, updated_at = clock_timestamp()
  where id = v_target and not banned
  returning coins into v_target_balance;
  if not found then raise exception 'المستخدم غير متاح للشحن'; end if;

  -- Keep the canonical wallet row synchronized with the profile balance.
  insert into public.wallets(user_id, coins, diamonds, updated_at)
  select p.id, p.coins, coalesce(p.diamonds, 0), clock_timestamp()
  from public.profiles p
  where p.id = v_target
  on conflict (user_id) do update
    set coins = excluded.coins,
        updated_at = excluded.updated_at;

  insert into public.coin_ledger(sender_id, recipient_id, amount, kind)
  values (v_actor, v_target, p_coins, 'transfer');

  insert into public.wallet_transactions(
    user_id, transaction_type, amount, currency, reference_type, reference_id, metadata
  )
  values (
    v_target, 'agent_recharge', p_coins, 'coins', 'recharge_agent', v_agent.id::text,
    jsonb_build_object('agent_id', v_agent.id, 'agent_number', v_agent.agent_number, 'balance_after', v_target_balance)
  );

  insert into public.recharge_agent_transactions(
    agent_id, agency_id, target_user_id, coins, commission_coins, agency_commission_coins
  )
  values (v_agent.id, v_agent.agency_id, v_target, p_coins, v_commission, v_agency_commission)
  returning id, reference_code into v_tx, v_ref;

  insert into public.app_notifications(user_id, title, body, kind, coins)
  values (
    v_target, 'تم شحن حسابك بنجاح',
    'وكيل الشحن: ' || v_agent.display_name || ' · الكمية: ' || p_coins || ' · رقم العملية: ' || v_ref,
    'notification', p_coins
  );

  return jsonb_build_object(
    'ok', true, 'transaction_id', v_tx, 'reference_code', v_ref, 'coins', p_coins,
    'balance_after', v_target_balance, 'commission_coins', v_commission,
    'agency_commission_coins', v_agency_commission
  );
end
$function$;
create or replace function public.get_profile_level_experience(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'wealth_xp', coalesce(p.gift_xp, 0),
    'wealth_level', coalesce(p.level, 1),
    'charm_xp', floor(coalesce(p.gift_received_points, 0)::numeric / 10),
    'activity_xp', floor(coalesce(p.app_seconds, 0)::numeric / 3600 * 10),
    'game_xp', floor((
      coalesce((select sum(rb.amount) from public.roulette_bets rb where rb.user_id = p.id), 0)
      + coalesce((select sum(fw.staked) from public.farm_wheel_rounds fw where fw.user_id = p.id), 0)
    )::numeric / 10),
    'game_config', coalesce((select s.value from public.app_settings s where s.key = 'game_level_system'), '{}'::jsonb),
    'wealth_config', coalesce((select s.value from public.app_settings s where s.key = 'gift_level_system'), '{}'::jsonb)
  )
  from public.profiles p
  where p.id = p_user_id
    and (select auth.uid()) is not null;
$function$;

revoke all on function public.get_profile_level_experience(uuid) from public, anon;
grant execute on function public.get_profile_level_experience(uuid) to authenticated;

create or replace function public.get_my_level_experience()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $function$
  select jsonb_build_object(
    'wealth_xp', coalesce(p.gift_xp, 0),
    'wealth_level', coalesce(p.level, 1),
    'charm_xp', floor(coalesce(p.gift_received_points, 0)::numeric / 10),
    'activity_xp', floor(coalesce(p.app_seconds, 0)::numeric / 3600 * 10),
    'game_xp', coalesce(p.game_xp, 0),
    'display_name', coalesce(nullif(p.display_name, ''), p.name, p.username, ''),
    'avatar_url', coalesce(p.avatar_url, p.avatar, ''),
    'game_config', coalesce((select s.value from public.app_settings s where s.key = 'game_level_system'), '{}'::jsonb),
    'wealth_config', coalesce((select s.value from public.app_settings s where s.key = 'gift_level_system'), '{}'::jsonb)
  )
  from public.profiles p
  where p.id = (select auth.uid());
$function$;

revoke all on function public.get_my_level_experience() from public, anon;
grant execute on function public.get_my_level_experience() to authenticated;

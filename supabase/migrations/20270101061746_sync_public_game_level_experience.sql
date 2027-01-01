alter table public.profiles
  add column if not exists game_xp bigint not null default 0;

update public.profiles p
set game_xp = floor((
  coalesce((select sum(rb.amount) from public.roulette_bets rb where rb.user_id = p.id), 0)
  + coalesce((select sum(fw.staked) from public.farm_wheel_rounds fw where fw.user_id = p.id), 0)
)::numeric / 10)::bigint;

create or replace function private.refresh_profile_game_xp(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $function$
  update public.profiles p
  set game_xp = floor((
    coalesce((select sum(rb.amount) from public.roulette_bets rb where rb.user_id = p_user_id), 0)
    + coalesce((select sum(fw.staked) from public.farm_wheel_rounds fw where fw.user_id = p_user_id), 0)
  )::numeric / 10)::bigint
  where p.id = p_user_id;
$function$;

create or replace function private.sync_profile_game_xp()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  old_user uuid;
  new_user uuid;
begin
  if tg_op <> 'INSERT' then
    old_user := old.user_id;
    perform private.refresh_profile_game_xp(old_user);
  end if;

  if tg_op <> 'DELETE' then
    new_user := new.user_id;
    if new_user is distinct from old_user then
      perform private.refresh_profile_game_xp(new_user);
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

drop trigger if exists roulette_bets_sync_profile_game_xp on public.roulette_bets;
create trigger roulette_bets_sync_profile_game_xp
after insert or update or delete on public.roulette_bets
for each row execute function private.sync_profile_game_xp();

drop trigger if exists farm_wheel_rounds_sync_profile_game_xp on public.farm_wheel_rounds;
create trigger farm_wheel_rounds_sync_profile_game_xp
after insert or update or delete on public.farm_wheel_rounds
for each row execute function private.sync_profile_game_xp();

revoke all on function private.refresh_profile_game_xp(uuid) from public, anon, authenticated;
revoke all on function private.sync_profile_game_xp() from public, anon, authenticated;

create or replace function public.get_profile_level_experience(p_user_id uuid)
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
    'game_config', coalesce((select s.value from public.app_settings s where s.key = 'game_level_system'), '{}'::jsonb),
    'wealth_config', coalesce((select s.value from public.app_settings s where s.key = 'gift_level_system'), '{}'::jsonb)
  )
  from public.profiles p
  where p.id = p_user_id;
$function$;

revoke all on function public.get_profile_level_experience(uuid) from public, anon;
grant execute on function public.get_profile_level_experience(uuid) to authenticated;

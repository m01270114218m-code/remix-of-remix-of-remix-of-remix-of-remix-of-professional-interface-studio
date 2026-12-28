-- Allow choosing the first profile name during onboarding.
-- Keep VIP5 enforcement for renames after onboarding is complete.
create or replace function public.enforce_vip_rename()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
begin
  if actor is null or actor <> new.id or new.name is not distinct from old.name then
    return new;
  end if;

  -- A user may choose their initial display name during account setup.
  -- VIP5 remains required for any later rename after setup is complete.
  if coalesce(old.setup_complete, false) = false then
    return new;
  end if;

  if exists (
    select 1
    from public.user_roles
    where user_id = actor and role = 'admin'
  ) then
    return new;
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = actor
      and coalesce(p.vip, 0) >= 5
      and (p.vip_until is null or p.vip_until > now())
  ) then
    raise exception 'تعديل الاسم متاح من VIP5';
  end if;

  return new;
end;
$function$;

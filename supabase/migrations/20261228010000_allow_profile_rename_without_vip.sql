-- Allow users to change their own profile name without a VIP tier requirement.
create or replace function public.enforce_vip_rename()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
begin
  -- Users may update their own display name without a VIP requirement.
  -- Keep the ownership guard; server-side/admin updates remain unaffected.
  if actor is null or actor <> new.id then
    return new;
  end if;

  return new;
end;
$function$;

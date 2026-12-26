create or replace function public.remove_agency_host(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_agency uuid;
begin
  if v_actor is null then
    raise exception 'سجّل الدخول أولاً';
  end if;
  if p_user_id is null then
    raise exception 'المضيف غير محدد';
  end if;

  select am.agency_id
    into v_agency
    from public.agency_members am
    join public.agencies a on a.id = am.agency_id
   where am.user_id = p_user_id
     and am.role = 'host'
     and (a.owner_id = v_actor or p_user_id = v_actor or public.is_app_admin())
   order by am.joined_at desc
   limit 1
   for update of am;

  if v_agency is null then
    raise exception 'لا توجد عضوية مضيف يمكن إزالتها أو لا تملك الصلاحية';
  end if;

  delete from public.agency_members
   where agency_id = v_agency and user_id = p_user_id and role = 'host';
  delete from public.agency_hosts
   where agency_id = v_agency and user_id = p_user_id;

  if not exists (
    select 1 from public.agency_members
     where user_id = p_user_id and role = 'host'
  ) and not exists (
    select 1 from public.agency_hosts
     where user_id = p_user_id
  ) then
    delete from public.user_roles where user_id = p_user_id and role = 'host';
  end if;

  return jsonb_build_object('ok', true, 'agency_id', v_agency, 'user_id', p_user_id);
end;
$function$;

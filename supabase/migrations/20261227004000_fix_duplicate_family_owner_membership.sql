create or replace function public.create_family_with_owner(
  p_name text,
  p_badge text,
  p_approval_required boolean,
  p_logo_url text default null::text
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_family_id uuid;
begin
  if v_user_id is null then
    raise exception 'يجب تسجيل الدخول لإنشاء العائلة';
  end if;

  if length(trim(coalesce(p_name, ''))) < 2 or length(trim(p_name)) > 30 then
    raise exception 'اسم العائلة غير صالح';
  end if;

  if length(trim(coalesce(p_badge, ''))) < 1 or length(trim(p_badge)) > 15 then
    raise exception 'ملصق العائلة غير صالح';
  end if;

  if exists (select 1 from public.family_members where user_id = v_user_id) then
    raise exception 'أنت عضو في عائلة بالفعل';
  end if;

  insert into public.families(owner_id, name, badge, approval_required, logo_url)
  values (v_user_id, trim(p_name), trim(p_badge), coalesce(p_approval_required, true), p_logo_url)
  returning id into v_family_id;

  return v_family_id;
end;
$function$;

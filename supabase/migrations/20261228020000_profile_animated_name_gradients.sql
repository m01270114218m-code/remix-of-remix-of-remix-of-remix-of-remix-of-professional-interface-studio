alter table public.profiles
  add column if not exists name_gradient jsonb;

create or replace function public.admin_set_profile_style(
  p_uid text,
  p_name_color text default null,
  p_id_color text default null,
  p_name_gradient jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  target uuid;
  gradient_enabled boolean := false;
  gradient_colors integer := 0;
begin
  if actor is null or not public.is_app_admin() then
    raise exception 'غير مصرح بتعديل ألوان المستخدمين';
  end if;

  if coalesce(p_name_color, '') <> '' and p_name_color !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'لون الاسم غير صالح';
  end if;
  if coalesce(p_id_color, '') <> '' and p_id_color !~ '^#[0-9A-Fa-f]{6}$' then
    raise exception 'لون الإيدي غير صالح';
  end if;

  if p_name_gradient is not null then
    gradient_enabled := coalesce((p_name_gradient->>'enabled')::boolean, false);
    if gradient_enabled then
      if jsonb_typeof(p_name_gradient->'colors') <> 'array' then
        raise exception 'اختر لونين على الأقل للتدرج';
      end if;
      select count(*) into gradient_colors
      from jsonb_array_elements_text(p_name_gradient->'colors') c
      where c ~ '^#[0-9A-Fa-f]{6}$';
      if gradient_colors < 2 or gradient_colors > 4
         or gradient_colors <> jsonb_array_length(p_name_gradient->'colors') then
        raise exception 'التدرج يجب أن يحتوي من لونين إلى أربعة ألوان صحيحة';
      end if;
      if coalesce(p_name_gradient->>'direction','horizontal') not in ('horizontal','vertical','diagonal','radial') then
        raise exception 'اتجاه التدرج غير صالح';
      end if;
      if coalesce(p_name_gradient->>'animation','shift') not in ('shift','flow','pulse','none') then
        raise exception 'طريقة الحركة غير صالحة';
      end if;
    end if;
  end if;

  select id into target
  from public.profiles
  where uid::text = p_uid or public_id = p_uid or special_id = p_uid
  order by case when uid::text = p_uid then 0 when special_id = p_uid then 1 else 2 end
  limit 1;

  if target is null then
    raise exception 'المستخدم غير موجود';
  end if;

  update public.profiles
  set name_color = nullif(p_name_color, ''),
      id_color = nullif(p_id_color, ''),
      name_gradient = case
        when p_name_gradient is null or not gradient_enabled then null
        else jsonb_build_object(
          'enabled', true,
          'id_enabled', coalesce((p_name_gradient->>'id_enabled')::boolean, false),
          'colors', p_name_gradient->'colors',
          'direction', coalesce(p_name_gradient->>'direction','horizontal'),
          'animation', coalesce(p_name_gradient->>'animation','shift'),
          'speed', greatest(0.4, least(10, coalesce((p_name_gradient->>'speed')::numeric, 2.5)))
        )
      end,
      updated_at = now()
  where id = target;

  insert into public.admin_audit(actor, action, target)
  values(actor, 'style', target::text);

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.admin_set_profile_style(text,text,text,jsonb) from public;
grant execute on function public.admin_set_profile_style(text,text,text,jsonb) to authenticated;

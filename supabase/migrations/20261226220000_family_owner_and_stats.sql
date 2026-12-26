-- Family creation must create the owner membership atomically. Family statistics
-- are exposed through a permission-checked RPC instead of a missing client RPC.

create or replace function public.create_family_with_owner(
  p_name text,
  p_badge text,
  p_approval_required boolean,
  p_logo_url text default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_family_id uuid;
begin
  if v_user_id is null then raise exception 'يجب تسجيل الدخول لإنشاء العائلة'; end if;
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
  insert into public.family_members(family_id, user_id, role)
  values (v_family_id, v_user_id, 'owner');
  return v_family_id;
end;
$$;

revoke all on function public.create_family_with_owner(text,text,boolean,text) from public;
grant execute on function public.create_family_with_owner(text,text,boolean,text) to authenticated;

insert into public.family_members(family_id, user_id, role)
select f.id, f.owner_id, 'owner'
from public.families f
where not exists (select 1 from public.family_members m where m.user_id = f.owner_id)
on conflict (family_id, user_id) do nothing;

create or replace function public.family_member_stats(_family_id uuid)
returns table(user_id uuid, joined_at timestamptz, moments bigint, likes bigint)
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'يجب تسجيل الدخول'; end if;
  if not exists (
    select 1 from public.family_members m
    where m.family_id = _family_id and m.user_id = auth.uid()
  ) and not exists (
    select 1 from public.families f
    where f.id = _family_id and f.owner_id = auth.uid()
  ) then
    raise exception 'غير مصرح بعرض إحصائيات هذه العائلة';
  end if;
  return query
  select fm.user_id, fm.joined_at,
         count(distinct mo.id)::bigint,
         count(ml.moment_id)::bigint
  from public.family_members fm
  left join public.moments mo on mo.author_id = fm.user_id
  left join public.moment_likes ml on ml.moment_id = mo.id
  where fm.family_id = _family_id
  group by fm.user_id, fm.joined_at
  order by fm.joined_at asc, fm.user_id asc;
end;
$$;

revoke all on function public.family_member_stats(uuid) from public;
grant execute on function public.family_member_stats(uuid) to authenticated;

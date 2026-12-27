create table if not exists public.user_bans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  banned_by uuid not null references public.profiles(id),
  reason text not null check (char_length(btrim(reason)) between 1 and 300),
  message text not null default '' check (char_length(message) <= 600),
  duration_minutes integer check (duration_minutes is null or duration_minutes between 1 and 525600),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  active boolean not null default true,
  lifted_at timestamptz
);
create index if not exists user_bans_user_active_idx on public.user_bans(user_id, active, created_at desc);
create unique index if not exists user_bans_one_active_per_user on public.user_bans(user_id) where active;
alter table public.user_bans enable row level security;
drop policy if exists user_bans_read_self_or_admin on public.user_bans;
create policy user_bans_read_self_or_admin on public.user_bans for select to authenticated
  using (user_id = (select auth.uid()) or public.is_app_admin());

drop policy if exists blocked_users_participant_read on public.blocked_users;
drop policy if exists "read own blocks" on public.blocked_users;
create policy blocked_users_participant_read on public.blocked_users for select to authenticated
  using (user_id = (select auth.uid()) or blocked_user_id = (select auth.uid()));

drop policy if exists private_messages_sender_soft_delete on public.private_messages;
create policy private_messages_sender_soft_delete on public.private_messages for update to authenticated
  using (sender_id = (select auth.uid())) with check (sender_id = (select auth.uid()));

drop policy if exists direct_messages_sender_delete on public.direct_messages;
create policy direct_messages_sender_delete on public.direct_messages for delete to authenticated
  using (sender_id = (select auth.uid()));

drop policy if exists app_notifications_admin_delete on public.app_notifications;
create policy app_notifications_admin_delete on public.app_notifications for delete to authenticated
  using (public.is_app_admin());

create or replace function public.admin_set_user_ban(
  p_user_id uuid, p_banned boolean, p_reason text, p_duration_minutes integer, p_message text
)
returns jsonb language plpgsql security definer set search_path to ''
as $function$
declare
  actor uuid := auth.uid();
  v_reason text := left(btrim(coalesce(p_reason, '')), 300);
  v_message text := left(coalesce(p_message, ''), 600);
  v_expires timestamptz;
  v_duration_label text;
begin
  if actor is null or not public.is_app_admin() then raise exception 'غير مصرح: هذه العملية لمسؤول التطبيق فقط'; end if;
  if p_user_id is null or p_user_id = actor then raise exception 'لا يمكن حظر هذا الحساب'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then raise exception 'المستخدم غير موجود'; end if;
  if coalesce(p_banned, false) then
    if v_reason = '' then raise exception 'اكتب سبب الحظر'; end if;
    if p_duration_minutes is not null and p_duration_minutes not between 1 and 525600 then raise exception 'مدة الحظر غير صحيحة'; end if;
    update public.user_bans set active = false, lifted_at = now() where user_id = p_user_id and active;
    v_expires := case when p_duration_minutes is null then null else now() + make_interval(mins => p_duration_minutes) end;
    insert into public.user_bans(user_id, banned_by, reason, message, duration_minutes, expires_at)
      values(p_user_id, actor, v_reason, v_message, p_duration_minutes, v_expires);
    update public.profiles set banned = true, account_status = 'banned', updated_at = now() where id = p_user_id;
    v_duration_label := case
      when p_duration_minutes is null then 'دائم'
      when p_duration_minutes < 60 then p_duration_minutes::text || ' دقيقة'
      when p_duration_minutes % 1440 = 0 then (p_duration_minutes / 1440)::text || ' يوم'
      when p_duration_minutes % 60 = 0 then (p_duration_minutes / 60)::text || ' ساعة'
      else p_duration_minutes::text || ' دقيقة' end;
    insert into public.app_notifications(user_id, title, body, kind, coins)
      values(p_user_id, 'تم إيقاف حسابك من التطبيق',
        'سبب الحظر: ' || v_reason || E'\n' || 'المدة: ' || v_duration_label ||
        case when v_message <> '' then E'\nرسالة الإدارة: ' || v_message else '' end, 'official', 0);
  else
    update public.user_bans set active = false, lifted_at = now() where user_id = p_user_id and active;
    update public.profiles set banned = false, account_status = case when account_status = 'banned' then 'active' else account_status end,
      updated_at = now() where id = p_user_id;
    insert into public.app_notifications(user_id, title, body, kind, coins)
      values(p_user_id, 'تم رفع الحظر عن حسابك', 'يمكنك الآن استخدام التطبيق مجددًا.', 'official', 0);
  end if;
  insert into public.admin_audit_logs(actor_id, action, entity_type, entity_id, details)
    values(actor, case when coalesce(p_banned,false) then 'user.ban' else 'user.unban' end, 'profile', p_user_id::text,
      jsonb_build_object('reason', v_reason, 'duration_minutes', p_duration_minutes, 'message', v_message, 'banned', coalesce(p_banned,false)));
  return jsonb_build_object('success', true, 'user_id', p_user_id, 'banned', coalesce(p_banned,false), 'expires_at', v_expires);
end;
$function$;

create or replace function public.admin_set_user_ban(p_user_id uuid, p_banned boolean, p_reason text default 'إجراء إداري')
returns jsonb language plpgsql security definer set search_path to ''
as $function$
begin
  return public.admin_set_user_ban(p_user_id, p_banned, p_reason, null, '');
end;
$function$;
revoke all on function public.admin_set_user_ban(uuid, boolean, text, integer, text) from public, anon;
grant execute on function public.admin_set_user_ban(uuid, boolean, text, integer, text) to authenticated;
revoke all on function public.admin_set_user_ban(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_user_ban(uuid, boolean, text) to authenticated;

create or replace function public.expire_user_bans()
returns integer language plpgsql security invoker set search_path to ''
as $function$
declare changed integer;
begin
  update public.user_bans set active = false, lifted_at = now() where active and expires_at is not null and expires_at <= now();
  update public.profiles p set banned = false,
    account_status = case when account_status = 'banned' then 'active' else account_status end, updated_at = now()
    where p.banned = true
      and exists (select 1 from public.user_bans b where b.user_id = p.id and b.expires_at is not null and b.expires_at <= now())
      and not exists (select 1 from public.user_bans b where b.user_id = p.id and b.active);
  get diagnostics changed = row_count;
  return changed;
end;
$function$;
revoke all on function public.expire_user_bans() from public, anon, authenticated;

create or replace function public.cleanup_expired_private_messages()
returns bigint language plpgsql security invoker set search_path to ''
as $function$
declare removed bigint := 0; n bigint := 0;
begin
  delete from public.private_messages where created_at < now() - interval '7 days';
  get diagnostics n = row_count; removed := removed + n;
  delete from public.direct_messages where created_at < now() - interval '7 days';
  get diagnostics n = row_count; removed := removed + n;
  return removed;
end;
$function$;
revoke all on function public.cleanup_expired_private_messages() from public, anon, authenticated;

create or replace function public.private_chat_messages_with_media(p_other_user_id uuid)
returns table(id uuid, sender_id uuid, body text, message_type text, media_url text, created_at timestamptz)
language sql stable security definer set search_path to 'public'
as $function$
  with conversation as (
    select mine.conversation_id from public.private_conversation_members mine
    join public.private_conversation_members other on other.conversation_id = mine.conversation_id
    where mine.user_id = auth.uid() and other.user_id = p_other_user_id
      and (select count(*) from public.private_conversation_members x where x.conversation_id = mine.conversation_id) = 2
    limit 1
  ),
  private_rows as (
    select pm.id, pm.sender_id, pm.body, pm.message_type, pm.media_url, pm.created_at
    from public.private_messages pm join conversation c on c.conversation_id = pm.conversation_id
    where pm.deleted_at is null and pm.created_at >= now() - interval '7 days'
  ),
  direct_rows as (
    select d.id, d.sender_id, d.body, 'text'::text as message_type, null::text as media_url, d.created_at
    from public.direct_messages d
    where ((d.sender_id = auth.uid() and d.recipient_id = p_other_user_id) or (d.sender_id = p_other_user_id and d.recipient_id = auth.uid()))
      and d.created_at >= now() - interval '7 days'
  )
  select * from (select * from private_rows union all select * from direct_rows) messages
  order by created_at desc, id desc limit 100;
$function$;
revoke all on function public.private_chat_messages_with_media(uuid) from public, anon;
grant execute on function public.private_chat_messages_with_media(uuid) to authenticated;

create or replace function public.my_conversations()
returns table(user_id uuid, display_name text, avatar_url text, body text, created_at timestamptz, from_me boolean, unread integer)
language sql stable security definer set search_path to 'public'
as $function$
  with private_rows as (
    select other.user_id as other_id, pm.id, pm.body, pm.created_at, pm.sender_id,
      (pm.sender_id = auth.uid()) as from_me,
      (pm.sender_id <> auth.uid() and pm.created_at > coalesce(mine.last_read_at, '-infinity'::timestamptz)) as unread
    from public.private_messages pm
    join public.private_conversation_members mine on mine.conversation_id = pm.conversation_id and mine.user_id = auth.uid()
    join public.private_conversation_members other on other.conversation_id = pm.conversation_id and other.user_id <> auth.uid()
    where pm.deleted_at is null and pm.created_at >= now() - interval '7 days'
  ),
  direct_rows as (
    select case when d.sender_id = auth.uid() then d.recipient_id else d.sender_id end as other_id,
      d.id, d.body, d.created_at, d.sender_id, (d.sender_id = auth.uid()) as from_me,
      (d.recipient_id = auth.uid() and d.read_at is null) as unread
    from public.direct_messages d where (d.sender_id = auth.uid() or d.recipient_id = auth.uid())
      and d.created_at >= now() - interval '7 days'
  ),
  all_rows as (select * from private_rows union all select * from direct_rows),
  latest as (select distinct on (r.other_id) r.other_id, r.id, r.body, r.created_at, r.sender_id, r.from_me
    from all_rows r order by r.other_id, r.created_at desc, r.id desc),
  waiting as (select r.other_id, count(*)::integer as n from all_rows r where r.unread group by r.other_id)
  select l.other_id, p.display_name, p.avatar_url, l.body, l.created_at, l.from_me, coalesce(w.n,0)
  from latest l join public.profiles p on p.id = l.other_id left join waiting w on w.other_id = l.other_id
  order by l.created_at desc limit 100;
$function$;
revoke all on function public.my_conversations() from public, anon;
grant execute on function public.my_conversations() to authenticated;

create or replace function public.delete_private_chat_message(p_message_id uuid)
returns boolean language plpgsql security invoker set search_path to ''
as $function$
declare removed integer;
begin
  update public.private_messages set deleted_at = now()
    where id = p_message_id and sender_id = auth.uid() and deleted_at is null;
  get diagnostics removed = row_count;
  if removed > 0 then return true; end if;
  delete from public.direct_messages where id = p_message_id and sender_id = auth.uid();
  get diagnostics removed = row_count;
  return removed > 0;
end;
$function$;
revoke all on function public.delete_private_chat_message(uuid) from public, anon;
grant execute on function public.delete_private_chat_message(uuid) to authenticated;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'expire-user-bans') then perform cron.unschedule(jobid) from cron.job where jobname = 'expire-user-bans'; end if;
  if exists (select 1 from cron.job where jobname = 'cleanup-private-messages-seven-days') then perform cron.unschedule(jobid) from cron.job where jobname = 'cleanup-private-messages-seven-days'; end if;
  perform cron.schedule('expire-user-bans', '*/5 * * * *', 'select public.expire_user_bans();');
  perform cron.schedule('cleanup-private-messages-seven-days', '15 * * * *', 'select public.cleanup_expired_private_messages();');
end $$;

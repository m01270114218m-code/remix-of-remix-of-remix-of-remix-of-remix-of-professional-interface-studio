create or replace function public.get_or_create_private_conversation(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  actor uuid := auth.uid();
  conversation uuid;
begin
  if actor is null then raise exception 'سجل الدخول أولاً'; end if;
  if p_other_user_id is null or p_other_user_id = actor then raise exception 'اختر مستخدمًا آخر'; end if;
  if not exists(select 1 from public.profiles where id = p_other_user_id and not banned) then
    raise exception 'الحساب غير موجود أو غير متاح';
  end if;
  if exists (
    select 1 from public.blocked_users b
    where (b.user_id = actor and b.blocked_user_id = p_other_user_id)
       or (b.user_id = p_other_user_id and b.blocked_user_id = actor)
  ) then
    raise exception 'لا يمكن بدء المحادثة بسبب إعدادات الحظر';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(least(actor::text,p_other_user_id::text)||':'||greatest(actor::text,p_other_user_id::text),0));
  select mine.conversation_id into conversation
  from public.private_conversation_members mine
  join public.private_conversation_members other_member on other_member.conversation_id = mine.conversation_id
  where mine.user_id = actor and other_member.user_id = p_other_user_id
    and (select count(*) from public.private_conversation_members m where m.conversation_id = mine.conversation_id) = 2
  limit 1;
  if conversation is null then
    insert into public.private_conversations default values returning id into conversation;
    insert into public.private_conversation_members(conversation_id,user_id)
    values (conversation,actor),(conversation,p_other_user_id);
  end if;
  return conversation;
end;
$function$;

drop policy if exists private_messages_sender_insert on public.private_messages;
create policy private_messages_sender_insert on public.private_messages
for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.private_conversation_members mine
    where mine.conversation_id = private_messages.conversation_id and mine.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.private_conversation_members other_member
    where other_member.conversation_id = private_messages.conversation_id
      and other_member.user_id <> (select auth.uid())
      and not exists (
        select 1 from public.blocked_users b
        where (b.user_id = (select auth.uid()) and b.blocked_user_id = other_member.user_id)
           or (b.user_id = other_member.user_id and b.blocked_user_id = (select auth.uid()))
      )
  )
);

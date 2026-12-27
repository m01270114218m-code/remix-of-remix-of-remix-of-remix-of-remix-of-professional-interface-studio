create or replace function public.private_chat_messages_with_media(p_other_user_id uuid)
returns table (
  id uuid,
  sender_id uuid,
  body text,
  message_type text,
  media_url text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path to 'public'
as $function$
  with conversation as (
    select mine.conversation_id
    from public.private_conversation_members mine
    join public.private_conversation_members other
      on other.conversation_id = mine.conversation_id
    where mine.user_id = auth.uid()
      and other.user_id = p_other_user_id
      and (select count(*) from public.private_conversation_members x where x.conversation_id = mine.conversation_id) = 2
    limit 1
  ),
  private_rows as (
    select pm.id, pm.sender_id, pm.body, pm.message_type, pm.media_url, pm.created_at
    from public.private_messages pm
    join conversation c on c.conversation_id = pm.conversation_id
    where pm.deleted_at is null
  ),
  direct_rows as (
    select d.id, d.sender_id, d.body, 'text'::text as message_type, null::text as media_url, d.created_at
    from public.direct_messages d
    where (d.sender_id = auth.uid() and d.recipient_id = p_other_user_id)
       or (d.sender_id = p_other_user_id and d.recipient_id = auth.uid())
  )
  select * from (
    select * from private_rows
    union all
    select * from direct_rows
  ) messages
  order by created_at desc, id desc
  limit 100;
$function$;

revoke all on function public.private_chat_messages_with_media(uuid) from public, anon;
grant execute on function public.private_chat_messages_with_media(uuid) to authenticated;

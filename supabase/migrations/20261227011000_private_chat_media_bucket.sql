insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'private-chat-media',
  'private-chat-media',
  false,
  26214400,
  array['image/jpeg','image/png','image/webp','image/gif','audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/aac','audio/wav']
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists private_chat_media_upload_own on storage.objects;
create policy private_chat_media_upload_own
on storage.objects for insert to authenticated
with check (
  bucket_id = 'private-chat-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists private_chat_media_read_conversation on storage.objects;
create policy private_chat_media_read_conversation
on storage.objects for select to authenticated
using (
  bucket_id = 'private-chat-media'
  and exists (
    select 1
    from public.private_messages pm
    join public.private_conversation_members pcm on pcm.conversation_id = pm.conversation_id
    where pm.media_url = objects.name
      and pm.deleted_at is null
      and pcm.user_id = (select auth.uid())
  )
);

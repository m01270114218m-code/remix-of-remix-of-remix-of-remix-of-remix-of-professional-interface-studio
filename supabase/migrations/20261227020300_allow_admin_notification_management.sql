drop policy if exists app_notifications_self_or_global_read on public.app_notifications;
create policy app_notifications_self_or_global_read on public.app_notifications
for select to authenticated
using (user_id is null or user_id = (select auth.uid()) or public.is_app_admin());

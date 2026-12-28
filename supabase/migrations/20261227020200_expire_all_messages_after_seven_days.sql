create or replace function public.cleanup_expired_private_messages()
returns bigint
language plpgsql
security invoker
set search_path to ''
as $function$
declare removed bigint := 0; n bigint := 0;
begin
  delete from public.private_messages where created_at < now() - interval '7 days';
  get diagnostics n = row_count; removed := removed + n;
  delete from public.direct_messages where created_at < now() - interval '7 days';
  get diagnostics n = row_count; removed := removed + n;
  delete from public.app_notifications where created_at < now() - interval '7 days';
  get diagnostics n = row_count; removed := removed + n;
  return removed;
end;
$function$;
revoke all on function public.cleanup_expired_private_messages() from public, anon, authenticated;

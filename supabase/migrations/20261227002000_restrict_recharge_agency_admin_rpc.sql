revoke all on function public.admin_set_recharge_agency_status(uuid, text) from anon, public;
grant execute on function public.admin_set_recharge_agency_status(uuid, text) to authenticated;

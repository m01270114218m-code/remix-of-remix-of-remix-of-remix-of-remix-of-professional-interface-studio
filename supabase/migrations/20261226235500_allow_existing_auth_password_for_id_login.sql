create or replace function private.verify_id_password(p_uid text, p_password text)
returns text
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_hash text;
  v_email text;
  v_attempts integer;
  v_locked_until timestamptz;
begin
  if p_uid is null or p_uid !~ '^[0-9]{1,20}$'
     or p_password is null or char_length(p_password) < 8 or char_length(p_password) > 72 then
    return null;
  end if;

  insert into private.id_login_attempts(public_uid, failed_attempts)
  values (p_uid, 0)
  on conflict (public_uid) do nothing;

  select failed_attempts, locked_until into v_attempts, v_locked_until
    from private.id_login_attempts where public_uid = p_uid for update;
  if v_locked_until is not null and v_locked_until > now() then return null; end if;

  select p.id, c.password_hash
    into v_user_id, v_hash
    from public.profiles p
    left join private.id_login_credentials c on c.user_id = p.id
   where p.uid::text = p_uid
     and p.banned is not true
     and coalesce(p.account_status, 'active') not in ('banned', 'disabled')
   limit 1;

  if v_user_id is not null and v_hash is null then
    select u.encrypted_password into v_hash
      from auth.users u
     where u.id = v_user_id;
  end if;

  if v_user_id is null or v_hash is null or extensions.crypt(p_password, v_hash) <> v_hash then
    update private.id_login_attempts
       set failed_attempts = case when locked_until is not null and locked_until <= now() then 1 else failed_attempts + 1 end,
           locked_until = case
             when (case when locked_until is not null and locked_until <= now() then 1 else failed_attempts + 1 end) >= 6
             then now() + interval '15 minutes' else null end,
           updated_at = now()
     where public_uid = p_uid;
    return null;
  end if;

  update private.id_login_attempts
     set failed_attempts = 0, locked_until = null, updated_at = now()
   where public_uid = p_uid;

  select u.email into v_email from auth.users u where u.id = v_user_id;
  return v_email;
end;
$function$;

revoke all on function private.verify_id_password(text, text) from public;
grant execute on function private.verify_id_password(text, text) to anon, authenticated;

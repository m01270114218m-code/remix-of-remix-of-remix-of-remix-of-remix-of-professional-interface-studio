-- Secure password-based sign-in using the existing numeric profile UID.
-- Passwords are also updated in Supabase Auth by the authenticated client; this
-- private table stores only a bcrypt verifier so an ID can be resolved safely.
create schema if not exists private;

create table if not exists private.id_login_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  password_hash text not null,
  updated_at timestamptz not null default now()
);

create table if not exists private.id_login_attempts (
  public_uid text primary key,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

revoke all on schema private from public, anon, authenticated;
grant usage on schema private to anon, authenticated;
revoke all on private.id_login_credentials from public, anon, authenticated;
revoke all on private.id_login_attempts from public, anon, authenticated;

create or replace function private.save_my_id_password(p_password text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_uid uuid;
begin
  v_uid := auth.uid();
  if v_uid is null then raise exception 'authentication required'; end if;
  if p_password is null or char_length(p_password) < 8 or char_length(p_password) > 72 then
    raise exception 'password must be between 8 and 72 characters';
  end if;
  insert into private.id_login_credentials(user_id, password_hash, updated_at)
  values (v_uid, extensions.crypt(p_password, extensions.gen_salt('bf', 12)), now())
  on conflict (user_id) do update
    set password_hash = excluded.password_hash, updated_at = now();
  return true;
end;
$$;

create or replace function private.verify_id_password(p_uid text, p_password text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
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

  select failed_attempts, locked_until
    into v_attempts, v_locked_until
    from private.id_login_attempts
   where public_uid = p_uid
   for update;

  if v_locked_until is not null and v_locked_until > now() then return null; end if;

  select p.id, c.password_hash
    into v_user_id, v_hash
    from public.profiles p
    join private.id_login_credentials c on c.user_id = p.id
   where p.uid::text = p_uid
     and p.banned is not true
     and p.banned is not true
     and coalesce(p.account_status, 'active') not in ('banned', 'disabled')
   limit 1;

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
$$;

create or replace function public.save_my_id_password(p_password text)
returns boolean
language sql
security invoker
set search_path = ''
as $$ select private.save_my_id_password(p_password); $$;

create or replace function public.verify_id_password(p_uid text, p_password text)
returns text
language sql
security invoker
set search_path = ''
as $$ select private.verify_id_password(p_uid, p_password); $$;

revoke all on function private.save_my_id_password(text) from public, anon, authenticated;
grant execute on function private.save_my_id_password(text) to authenticated;
revoke all on function private.verify_id_password(text, text) from public, anon, authenticated;
grant execute on function private.verify_id_password(text, text) to anon, authenticated;
revoke all on function public.save_my_id_password(text) from public, anon, authenticated;
grant execute on function public.save_my_id_password(text) to authenticated;
revoke all on function public.verify_id_password(text, text) from public, anon, authenticated;
grant execute on function public.verify_id_password(text, text) to anon, authenticated;

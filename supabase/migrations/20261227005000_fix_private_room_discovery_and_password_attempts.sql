alter table private.room_password_attempts
  add column if not exists locked_until timestamptz;

create or replace function private.can_access_room(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.rooms r
    where r.id = p_room_id
      and r.status = 'active'
      and r.room_type in ('public', 'private')
  );
$function$;

create or replace function public.save_my_id_password(p_password text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'authentication required';
  end if;
  return private.save_my_id_password(p_password);
end;
$function$;

revoke all on function public.save_my_id_password(text) from public, anon;
grant execute on function public.save_my_id_password(text) to authenticated;

create or replace function public.join_room(p_room_id uuid, p_password text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := auth.uid();
  existing_seen timestamptz;
  room_owner uuid;
  room_kind text;
  room_status text;
  stored_hash text;
  attempts integer := 0;
  current_lock timestamptz;
begin
  if actor is null then raise exception 'سجّل الدخول أولاً'; end if;
  if exists(select 1 from public.profiles where id=actor and banned) then
    raise exception 'الحساب محظور';
  end if;
  if exists(select 1 from public.room_bans b where b.room_id=p_room_id and b.user_id=actor) then
    raise exception 'تم طردك من هذه الغرفة؛ اطلب من المالك فك الطرد';
  end if;

  select r.owner_id, r.room_type, r.status
    into room_owner, room_kind, room_status
    from public.rooms r where r.id = p_room_id;
  if room_owner is null then raise exception 'الغرفة غير موجودة'; end if;
  if room_status <> 'active' then raise exception 'الغرفة مغلقة حالياً'; end if;

  if room_kind = 'private' and room_owner <> actor then
    select rp.password_hash into stored_hash
      from private.room_passwords rp where rp.room_id = p_room_id;
    if stored_hash is null or p_password is null then
      return jsonb_build_object('ok',false,'error','ROOM_PASSWORD_REQUIRED');
    end if;

    perform pg_advisory_xact_lock(hashtextextended(actor::text || p_room_id::text, 0));
    select a.attempt_count, a.locked_until
      into attempts, current_lock
      from private.room_password_attempts a
      where a.room_id = p_room_id and a.user_id = actor
      for update;

    if current_lock is not null and current_lock > now() then
      return jsonb_build_object('ok',false,'error','ROOM_PASSWORD_RATE_LIMIT','locked_until',current_lock);
    end if;

    if extensions.crypt(p_password, stored_hash) is distinct from stored_hash then
      insert into private.room_password_attempts(room_id,user_id,attempt_count,window_started_at,locked_until)
      values (p_room_id,actor,1,now(),null)
      on conflict (room_id,user_id) do update set
        attempt_count = case
          when private.room_password_attempts.locked_until is not null
               and private.room_password_attempts.locked_until <= now()
            then 1
          else private.room_password_attempts.attempt_count + 1
        end,
        window_started_at = case
          when private.room_password_attempts.locked_until is not null
               and private.room_password_attempts.locked_until <= now()
            then now()
          else private.room_password_attempts.window_started_at
        end,
        locked_until = case
          when (case
            when private.room_password_attempts.locked_until is not null
                 and private.room_password_attempts.locked_until <= now()
              then 1
            else private.room_password_attempts.attempt_count + 1
          end) >= 5
            then now() + interval '5 minutes'
          else null
        end;
      select attempt_count, locked_until into attempts, current_lock
        from private.room_password_attempts
        where room_id=p_room_id and user_id=actor;
      if current_lock is not null and current_lock > now() then
        return jsonb_build_object('ok',false,'error','ROOM_PASSWORD_RATE_LIMIT','locked_until',current_lock);
      end if;
      return jsonb_build_object('ok',false,'error','ROOM_PASSWORD_INVALID','attempts_remaining',greatest(0,5-attempts));
    end if;

    delete from private.room_password_attempts where room_id=p_room_id and user_id=actor;
  elsif room_kind not in ('public', 'private') then
    raise exception 'نوع الغرفة غير صالح';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(actor::text, 0));
  update public.room_seats set user_id=null, seat_status='available', updated_at=now()
    where user_id=actor and room_id <> p_room_id;
  delete from public.room_members where user_id=actor and room_id <> p_room_id;
  select last_seen_at into existing_seen from public.room_members
    where room_id=p_room_id and user_id=actor for update;
  if found and existing_seen > now() - interval '60 seconds' then
    return jsonb_build_object('ok',true,'switched',true);
  end if;
  update public.room_seats set user_id=null, seat_status='available', updated_at=now()
    where room_id=p_room_id and user_id=actor;
  insert into public.room_members(room_id,user_id,role,joined_at,last_seen_at)
    values(p_room_id,actor,case when room_owner=actor then 'owner' else 'member' end,now(),now())
    on conflict(room_id,user_id) do update
      set role=case when room_owner=actor then 'owner' else public.room_members.role end,
          joined_at=excluded.joined_at,last_seen_at=excluded.last_seen_at;
  return jsonb_build_object('ok',true);
end;
$function$;

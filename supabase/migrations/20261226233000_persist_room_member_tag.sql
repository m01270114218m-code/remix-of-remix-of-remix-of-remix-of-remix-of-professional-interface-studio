alter table public.rooms
  add column if not exists member_tag_text text not null default 'مجموعة العضوية 01',
  add column if not exists member_tag_style text not null default 'blue';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'rooms_member_tag_style_check'
      and conrelid = 'public.rooms'::regclass
  ) then
    alter table public.rooms
      add constraint rooms_member_tag_style_check
      check (member_tag_style in ('blue', 'gold', 'rose', 'mint'));
  end if;
end
$$;

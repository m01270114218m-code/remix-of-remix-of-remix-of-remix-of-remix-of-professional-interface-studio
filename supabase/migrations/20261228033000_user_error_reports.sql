create table if not exists public.app_error_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  reporter_name text not null default '',
  reporter_uid text,
  source text not null default 'app',
  page_path text not null default '',
  room_id text,
  error_message text not null,
  user_agent text,
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null
);

create index if not exists app_error_reports_open_created_idx
  on public.app_error_reports (created_at desc)
  where status = 'open';

alter table public.app_error_reports enable row level security;

revoke all on table public.app_error_reports from anon, authenticated, public;
grant select, insert, update on table public.app_error_reports to authenticated;

drop policy if exists "Users submit their own error reports" on public.app_error_reports;
create policy "Users submit their own error reports"
  on public.app_error_reports
  for insert
  to authenticated
  with check (
    reporter_id = (select auth.uid())
    and status = 'open'
    and resolved_at is null
    and resolved_by is null
  );

drop policy if exists "App admins read error reports" on public.app_error_reports;
create policy "App admins read error reports"
  on public.app_error_reports
  for select
  to authenticated
  using (public.is_app_admin());

drop policy if exists "App admins resolve error reports" on public.app_error_reports;
create policy "App admins resolve error reports"
  on public.app_error_reports
  for update
  to authenticated
  using (public.is_app_admin())
  with check (public.is_app_admin());

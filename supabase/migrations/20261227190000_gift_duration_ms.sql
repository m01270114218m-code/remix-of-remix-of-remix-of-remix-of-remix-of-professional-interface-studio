alter table public.app_catalog
  add column if not exists duration_ms integer not null default 2000;

update public.app_catalog
set duration_ms = case
  when coalesce(metadata->>'duration_ms', '') ~ '^[0-9]+$'
    then greatest(1000, least(12000, (metadata->>'duration_ms')::numeric))::integer
  else 2000
end
where kind = 'gift';

update public.app_catalog
set duration_ms = 4500
where kind = 'gift' and name ilike '%سيار%';

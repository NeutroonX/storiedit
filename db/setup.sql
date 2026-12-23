-- Everything Storied IT keeps on a server. Paste it into the Supabase SQL editor and press Run. Running it again is safe.

-- The waitlist and its codes. The tag changes with every write, so two writes at once cannot both succeed.
create table if not exists public.records (
  path text primary key,
  data jsonb not null,
  tag text not null
);

create table if not exists public.visits (
  id uuid primary key,
  started_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  invite text,
  ip inet,
  country text,
  region text,
  city text,
  app text,
  device jsonb not null default '{}'
);
create index if not exists visits_started on public.visits (started_at desc);

create table if not exists public.events (
  id bigint generated always as identity primary key,
  visit uuid not null references public.visits (id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null,
  name text not null,
  page text,
  detail jsonb
);
create index if not exists events_kind on public.events (kind, at desc);
create index if not exists events_visit on public.events (visit);

create or replace view public.week_totals with (security_invoker = true) as
select
  (select count(*)::int from public.visits where started_at > now() - interval '7 days') as visits,
  (select count(distinct invite)::int from public.visits where started_at > now() - interval '7 days') as people,
  (select count(*)::int from public.events where kind = 'error' and at > now() - interval '7 days') as errors;

create or replace view public.week_usage with (security_invoker = true) as
select kind, name, count(*)::int as times, count(distinct visit)::int as visits
from public.events
where kind in ('page', 'action', 'diary') and at > now() - interval '7 days'
group by kind, name;

create or replace view public.week_speed with (security_invoker = true) as
select name, count(*)::int as samples, percentile_cont(0.75) within group (order by (detail ->> 'value')::float8) as value
from public.events
where kind = 'speed' and at > now() - interval '7 days'
group by name;

-- Only the site's own server may read or write. The public key gets nothing.
alter table public.records enable row level security;
alter table public.visits enable row level security;
alter table public.events enable row level security;
revoke all on public.records, public.visits, public.events, public.week_totals, public.week_usage, public.week_speed from anon, authenticated;
grant select, insert, update, delete on public.records, public.visits, public.events to service_role;
grant select on public.week_totals, public.week_usage, public.week_speed to service_role;

-- Every hour: IP addresses older than 7 days are erased, and everything about a visit after 90 days.
create extension if not exists pg_cron;
select cron.schedule('storied-it-forget', '7 * * * *', $$
  update public.visits set ip = null where ip is not null and started_at < now() - interval '7 days';
  delete from public.visits where started_at < now() - interval '90 days';
$$);

-- Site traffic tracking for the owner desk. Stores only a random visitor ID, the site area and the time.
-- No IP addresses, user agents or personal data are stored.
create table if not exists page_visits (
  id bigserial primary key,
  visitor_id text not null,
  area text not null,
  path text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists page_visits_created_at_idx on page_visits (created_at);
create index if not exists page_visits_visitor_area_idx on page_visits (visitor_id, area, created_at desc);

create table if not exists site_stats_meta (
  key text primary key,
  value text not null
);
insert into site_stats_meta (key, value) values ('tracking_started_at', now()::text) on conflict (key) do nothing;

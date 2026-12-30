-- Counts only. No AI questions, answers, vehicle details or IP addresses are stored.
create table if not exists engagement_events (
  id bigserial primary key,
  event text not null check (event in (
    'chat', 'scanner_ask', 'scanner_explain',
    'download_click', 'get_app_click',
    'install_accepted', 'install_dismissed', 'ios_instructions'
  )),
  visitor_id text not null,
  user_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists engagement_events_created_at_idx on engagement_events (created_at);
create index if not exists engagement_events_visitor_idx on engagement_events (visitor_id);

-- Browsers identified as belonging to the owner or staff, including after they log out.
create table if not exists engagement_internal_visitors (
  visitor_id text primary key,
  created_at timestamptz not null default now()
);

insert into site_stats_meta (key, value)
values ('engagement_tracking_started_at', now()::text)
on conflict (key) do nothing;

-- iPhone installation instructions already had page-view records.
insert into engagement_events (event, visitor_id, created_at)
select 'ios_instructions', visitor_id, created_at
from page_visits
where split_part(split_part(path, '?', 1), '#', 1) in ('/download/apple', '/download/apple/');

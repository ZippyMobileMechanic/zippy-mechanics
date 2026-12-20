create table if not exists users (
  id uuid primary key,
  email text not null unique,
  password_hash text not null,
  name text not null,
  role text not null check (role in ('customer', 'mechanic', 'admin')),
  phone text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists sessions_user_id_idx on sessions (user_id);

create table if not exists mechanic_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  display_name text not null,
  bio text not null default '',
  city text not null default '',
  lat double precision not null default 42.2831,
  lng double precision not null default -87.9531,
  service_radius_miles integer not null default 15,
  hourly_rate_cents integer not null default 9000,
  skills jsonb not null default '[]'::jsonb,
  certifications jsonb not null default '[]'::jsonb,
  tools text not null default '',
  vehicle text not null default '',
  availability jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected')),
  contractor_ack boolean not null default false,
  w9_legal_name text not null default '',
  w9_business_name text not null default '',
  w9_tax_class text not null default '',
  w9_address text not null default '',
  w9_mock_last4 text not null default '',
  w9_status text not null default 'not_started',
  background_check_status text not null default 'not_started',
  rating_avg numeric(3,2) not null default 0,
  rating_count integer not null default 0,
  jobs_completed integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists jobs (
  id uuid primary key,
  customer_id uuid not null references users(id),
  mechanic_id uuid references users(id),
  status text not null check (status in ('requested', 'accepted', 'en_route', 'in_progress', 'completed', 'declined', 'cancelled')),
  service_type text not null,
  problem text not null,
  vehicle_year integer not null,
  vehicle_make text not null,
  vehicle_model text not null,
  location_label text not null,
  lat double precision not null,
  lng double precision not null,
  scheduled_at timestamptz not null,
  quote_labor_cents integer not null,
  quote_travel_cents integer not null,
  quote_parts_cents integer not null,
  quote_total_cents integer not null,
  platform_fee_cents integer not null,
  mechanic_payout_cents integer not null,
  payment_status text not null default 'mock_authorized',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists jobs_customer_id_idx on jobs (customer_id);
create index if not exists jobs_mechanic_id_idx on jobs (mechanic_id);
create index if not exists jobs_status_idx on jobs (status);

create table if not exists job_events (
  id uuid primary key,
  job_id uuid not null references jobs(id) on delete cascade,
  status text not null,
  note text not null default '',
  actor_id uuid references users(id),
  created_at timestamptz not null default now()
);

create index if not exists job_events_job_id_idx on job_events (job_id);

create table if not exists reviews (
  id uuid primary key,
  job_id uuid not null unique references jobs(id) on delete cascade,
  customer_id uuid not null references users(id),
  mechanic_id uuid not null references users(id),
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists app_meta (
  key text primary key,
  value text not null
);

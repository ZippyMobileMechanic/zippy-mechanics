-- Key Programming service: customer key requests and key-programming-only technician applications.
-- Safe to run more than once.

alter table jobs add column if not exists is_key_programming boolean not null default false;
alter table jobs add column if not exists key_need text not null default '';
alter table jobs add column if not exists key_contact_name text not null default '';
alter table jobs add column if not exists key_contact_email text not null default '';
alter table jobs add column if not exists key_vin text not null default '';

create index if not exists jobs_key_programming_open_idx on jobs (is_key_programming, status) where is_key_programming;

-- Key-programming-only technicians: approved without the ASE-style skills test.
alter table mechanic_profiles add column if not exists is_key_programming_tech boolean not null default false;

create table if not exists key_programming_applications (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text not null,
  service_area text not null default '',
  lat double precision,
  lng double precision,
  years_experience integer not null default 0,
  tools text not null default '',
  makes text not null default '',
  agree_1099 boolean not null default false,
  notes text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  mechanic_user_id uuid references users(id) on delete set null,
  setup_token_hash text,
  setup_expires_at timestamptz,
  ip_hash text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists key_programming_applications_created_idx on key_programming_applications (created_at desc);
create index if not exists key_programming_applications_setup_idx on key_programming_applications (setup_token_hash);

-- Towing service: customer tow requests and tow / transport partner applications.
alter table jobs add column if not exists is_towing boolean not null default false;
alter table jobs add column if not exists tow_dropoff text not null default '';
alter table jobs add column if not exists tow_runs text not null default '';
create index if not exists jobs_towing_open_idx on jobs (is_towing, status) where is_towing;

-- Tow / transport partners: approved without the ASE-style skills test.
alter table mechanic_profiles add column if not exists is_tow_partner boolean not null default false;

create table if not exists tow_partner_applications (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text not null,
  service_area text not null default '',
  lat double precision,
  lng double precision,
  equipment text not null default '',
  max_weight text not null default '',
  insured boolean,
  agree_1099 boolean not null default false,
  notes text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  mechanic_user_id uuid references users(id) on delete set null,
  setup_token_hash text,
  setup_expires_at timestamptz,
  ip_hash text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tow_partner_applications_created_idx on tow_partner_applications (created_at desc);
create index if not exists tow_partner_applications_setup_idx on tow_partner_applications (setup_token_hash);

-- Fleet owners: businesses that manage several vehicles and request mobile service for them.
alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (role in ('customer', 'mechanic', 'admin', 'dealership', 'fleet'));

alter table users add column if not exists is_guest boolean not null default false;

create table if not exists fleet_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  company_name text not null,
  contact_name text not null,
  fleet_size integer not null default 1,
  city text not null,
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz not null default now()
);

create table if not exists fleet_vehicles (
  id uuid primary key,
  owner_id uuid not null references users(id) on delete cascade,
  vehicle_year integer not null,
  vehicle_make text not null,
  vehicle_model text not null,
  unit_number text not null default '',
  plate text not null default '',
  mileage integer not null default 0,
  retired boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists fleet_vehicles_owner_idx on fleet_vehicles (owner_id);

alter table jobs add column if not exists fleet_vehicle_id uuid references fleet_vehicles(id) on delete set null;
alter table jobs add column if not exists fleet_batch_id uuid;
alter table jobs add column if not exists fleet_company_name text not null default '';
create index if not exists jobs_fleet_batch_idx on jobs (fleet_batch_id);

-- Emergency roadside: priority jobs broadcast to the nearest available mechanics.
alter table jobs alter column mechanic_id drop not null;
alter table jobs add column if not exists is_emergency boolean not null default false;
alter table jobs add column if not exists roadside_type text not null default '';
alter table jobs add column if not exists contact_phone text not null default '';
alter table jobs add column if not exists roadside_parts_cents integer not null default 0;
create index if not exists jobs_emergency_idx on jobs (is_emergency) where is_emergency;

-- Battery price each mechanic charges for a roadside battery replacement (parts pass through to the mechanic).
alter table mechanic_profiles add column if not exists battery_price_cents integer not null default 18900;

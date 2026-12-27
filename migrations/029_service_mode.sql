-- Mechanic Service mode: gated on-site diagnosis (VIN, scanner, battery test, DTC codes) and parts with markup.
-- Idempotent: safe to run more than once.

create table if not exists job_service_mode (
  job_id uuid primary key references jobs(id) on delete cascade,
  -- Step 1: manual year/make/model fallback, used only when the NHTSA decode did not return the vehicle.
  manual_year text not null default '',
  manual_make text not null default '',
  manual_model text not null default '',
  manual_engine text not null default '',
  manual_trim text not null default '',
  vehicle_confirmed_at timestamptz,
  -- Step 2: scanner connected and diagnosis run.
  scanner_name text not null default '',
  diagnosis_at timestamptz,
  -- Step 3: battery test.
  battery_voltage numeric(5,2),
  battery_cca_measured integer,
  battery_cca_rated integer,
  battery_result text not null default '' check (battery_result in ('', 'good', 'charge', 'replace')),
  battery_tested_at timestamptz,
  -- Step 4: codes saved (an empty list is allowed: "no codes stored").
  codes_saved_at timestamptz,
  -- Parts estimate finalized by the mechanic (added to the job total).
  parts_finalized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists job_service_codes (
  id uuid primary key,
  job_id uuid not null references jobs(id) on delete cascade,
  code text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (job_id, code)
);
create index if not exists job_service_codes_job_idx on job_service_codes (job_id);

create table if not exists job_service_parts (
  id uuid primary key,
  job_id uuid not null references jobs(id) on delete cascade,
  dtc_code text not null default '',
  part_name text not null,
  store text not null default '',
  product_url text not null default '',
  -- Mechanic-only: what the mechanic paid. Never sent to customers.
  cost_cents integer not null default 0 check (cost_cents >= 0),
  markup_percent numeric(6,2) not null default 30 check (markup_percent >= 0),
  customer_price_cents integer not null default 0 check (customer_price_cents >= 0),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists job_service_parts_job_idx on job_service_parts (job_id);

-- Customer price of the finalized Service mode parts, included in quote_total_cents.
alter table jobs add column if not exists service_parts_cents integer not null default 0;
-- Job total as it was before Service mode parts were first added, so re-saving parts never double counts.
alter table jobs add column if not exists service_base_total_cents integer;

-- Insurance companies: claim photo inspections done by nearby mobile mechanics.
alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (role in ('customer', 'mechanic', 'admin', 'dealership', 'fleet', 'insurer'));

create table if not exists insurer_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  company_name text not null,
  adjuster_name text not null,
  phone text not null default '',
  created_at timestamptz not null default now()
);

alter table jobs add column if not exists is_inspection boolean not null default false;
alter table jobs add column if not exists claim_number text not null default '';
alter table jobs add column if not exists vin text not null default '';
alter table jobs add column if not exists owner_contact text not null default '';
alter table jobs add column if not exists damage_notes text not null default '';
alter table jobs add column if not exists due_date date;
alter table jobs add column if not exists insurer_company_name text not null default '';
alter table jobs add column if not exists inspection_submitted_at timestamptz;
create index if not exists jobs_inspection_idx on jobs (is_inspection) where is_inspection;

create table if not exists inspection_photos (
  id uuid primary key,
  job_id uuid not null references jobs(id) on delete cascade,
  mechanic_id uuid references users(id) on delete set null,
  slot text not null,
  note text not null default '',
  mime_type text not null default 'image/jpeg',
  byte_size integer not null,
  data bytea not null,
  taken_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists inspection_photos_job_idx on inspection_photos (job_id);

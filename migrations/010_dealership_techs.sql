-- Dealership technicians applying to pick up side jobs as 1099 mechanics.
alter table mechanic_profiles add column if not exists is_dealership_tech boolean not null default false;
alter table mechanic_profiles add column if not exists dealership_employer text not null default '';
alter table mechanic_profiles add column if not exists dealership_city text not null default '';
alter table mechanic_profiles add column if not exists brands text not null default '';
alter table mechanic_profiles add column if not exists years_experience integer not null default 0;
alter table mechanic_profiles add column if not exists side_job_windows jsonb not null default '{}'::jsonb;
alter table mechanic_profiles add column if not exists has_own_tools boolean;
alter table mechanic_profiles add column if not exists has_own_vehicle boolean;

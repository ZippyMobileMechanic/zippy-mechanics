-- The owner is also an approved mechanic, using the same admin account and login.
-- Customers do not book this profile directly; Zippy assigns these jobs from the admin desk.
alter table mechanic_profiles add column if not exists is_owner boolean not null default false;
alter table mechanic_profiles add column if not exists is_staff boolean not null default false;
alter table mechanic_profiles add column if not exists covers_all_illinois boolean not null default false;

insert into mechanic_profiles (
  user_id, display_name, status, skills, service_radius_miles,
  payout_percent, payout_percent_override, is_owner, covers_all_illinois
)
select u.id,
       coalesce(nullif(trim(u.name), ''), 'Zippy Mobile Mechanic'),
       'approved',
       '["oil","brakes","battery","diagnostics","tire","check_engine","cooling","multipoint","oil_leak","suspension","alternator_starter","transmission","exhaust","engine_rebuild","transmission_rebuild","key_programming","towing","other"]'::jsonb,
       1000, 0, true, true, true
from users u
where u.role = 'admin'
  and (lower(u.email) = 'zippymobilemechanicowner@gmail.com' or u.id = '33333333-3333-4333-8333-333333333301')
on conflict (user_id) do nothing;

-- Jobs the owner or Zippy staff work themselves never create a mechanic payout. The whole amount stays with Zippy.
create or replace function keep_owner_job_revenue() returns trigger as $$
begin
  if new.mechanic_id is not null and exists (select 1 from users u where u.id = new.mechanic_id and u.role in ('admin', 'staff')) then
    new.platform_fee_cents := greatest(0, coalesce(new.quote_labor_cents, 0))
      + greatest(0, coalesce(new.quote_travel_cents, 0))
      + case when coalesce(new.is_emergency, false) then greatest(0, coalesce(new.roadside_parts_cents, 0)) else greatest(0, coalesce(new.quote_parts_cents, 0)) end
      + greatest(0, coalesce(new.service_parts_cents, 0));
    new.mechanic_payout_cents := 0;
    new.mechanic_payout_percent := 0;
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists jobs_keep_owner_job_revenue on jobs;
create trigger jobs_keep_owner_job_revenue
  before insert or update on jobs
  for each row execute function keep_owner_job_revenue();

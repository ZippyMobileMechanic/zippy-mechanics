-- Dealership full-time hire pricing: $1,000/month Zippy service fee (owner platform fee),
-- at least $50/hour per technician, minimum 2 technicians.
alter table dealership_hire_requests add column if not exists hourly_wage numeric(8,2) not null default 50;
alter table dealership_hire_requests add column if not exists hours_per_week numeric(5,1) not null default 40;
-- Monthly Zippy service fee recorded as the owner's platform fee for this hire request.
alter table dealership_hire_requests add column if not exists service_fee_cents integer not null default 100000;
alter table dealership_hire_requests alter column mechanics_needed set default 2;

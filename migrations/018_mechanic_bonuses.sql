-- Mechanic bonuses (independent mechanics and dealership techs, both 1099 contractors).
-- Sign-on bonus: one-time $1,000.00 once a mechanic reaches 100 completed, paid work orders (reward visits count).
-- Holiday bonus: $100 per US federal holiday (no work required) when, on the holiday, the mechanic has
-- 100+ lifetime completed jobs and at least 5 completed jobs in the 30 days before the holiday.
-- Only jobs completed before the holiday starts count: no work is required on holidays, and declining or
-- not taking jobs on a holiday never counts against the mechanic.
create table if not exists mechanic_bonuses (
  id uuid primary key,
  mechanic_id uuid not null references users(id) on delete cascade,
  bonus_type text not null check (bonus_type in ('sign_on', 'holiday')),
  amount_cents integer not null,
  holiday_date date,
  holiday_name text not null default '',
  status text not null default 'owed' check (status in ('owed', 'paid')),
  earned_at timestamptz not null default now(),
  paid_at timestamptz,
  paid_by uuid references users(id) on delete set null,
  lifetime_completed integer not null default 0,
  recent_completed integer not null default 0,
  check ((bonus_type = 'holiday') = (holiday_date is not null))
);
create index if not exists mechanic_bonuses_mechanic_idx on mechanic_bonuses (mechanic_id, earned_at desc);
-- Awarded once only: one sign-on bonus per mechanic, one holiday bonus per mechanic per holiday.
create unique index if not exists mechanic_bonuses_sign_on_idx on mechanic_bonuses (mechanic_id) where bonus_type = 'sign_on';
create unique index if not exists mechanic_bonuses_holiday_idx on mechanic_bonuses (mechanic_id, holiday_date) where bonus_type = 'holiday';

-- Launch date of the bonus program (Chicago date). Holidays before this date are never backfilled.
insert into app_meta (key, value)
values ('mechanic_bonuses_launch_date', to_char((now() at time zone 'America/Chicago')::date, 'YYYY-MM-DD'))
on conflict (key) do nothing;

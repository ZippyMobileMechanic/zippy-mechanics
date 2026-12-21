-- ASE-style skills test: approval and the per-mechanic payout tier depend on the test score.
alter table mechanic_profiles add column if not exists payout_percent integer not null default 75;
alter table mechanic_profiles add column if not exists payout_percent_override boolean not null default false;

create table if not exists mechanic_test_attempts (
  id uuid primary key,
  mechanic_id uuid not null references users(id) on delete cascade,
  question_order jsonb not null,
  choice_orders jsonb not null,
  answers jsonb not null default '{}'::jsonb,
  correct_count integer,
  score_percent integer,
  payout_percent integer,
  passed boolean,
  started_at timestamptz not null default now(),
  submitted_at timestamptz
);
create index if not exists mechanic_test_attempts_mechanic_idx on mechanic_test_attempts (mechanic_id, started_at desc);

-- Each job remembers the payout tier used for its split.
alter table jobs add column if not exists mechanic_payout_percent integer;

-- Demo mechanic Luis: record a 100% passing attempt (75% tier) so demos keep working.
insert into mechanic_test_attempts (id, mechanic_id, question_order, choice_orders, answers, correct_count, score_percent, payout_percent, passed, started_at, submitted_at)
select gen_random_uuid(), u.id, '[]'::jsonb, '{}'::jsonb, '{}'::jsonb, 50, 100, 75, true, now(), now()
from users u
where u.email = 'luis@zippy.demo'
  and not exists (select 1 from mechanic_test_attempts a where a.mechanic_id = u.id);

-- Recompute splits that have not been paid out: parts and roadside battery now pass through 100% to the mechanic,
-- and labor + travel (or the flat roadside/inspection fee) use the assigned mechanic's payout_percent (default 75).
with calc as (
  select j.id,
         coalesce(m.payout_percent, 75) as pct,
         (j.quote_labor_cents + j.quote_travel_cents) as fee_base,
         case when j.is_emergency then greatest(j.roadside_parts_cents, 0) else greatest(j.quote_parts_cents, 0) end as parts
  from jobs j
  left join mechanic_profiles m on m.user_id = j.mechanic_id
  where j.payout_paid_at is null
)
update jobs j
set mechanic_payout_percent = calc.pct,
    mechanic_payout_cents = round(calc.fee_base * calc.pct / 100.0) + calc.parts,
    platform_fee_cents = calc.fee_base - round(calc.fee_base * calc.pct / 100.0)
from calc
where calc.id = j.id;

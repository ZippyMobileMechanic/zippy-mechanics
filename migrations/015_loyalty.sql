-- Zippy Rewards: customer-only loyalty points.
-- Earn 10 points per $1 the customer actually paid (1,000 points per $100) once a visit is completed and paid.
-- 10,000 points = free Oil Change; 25,000 points = free Routine Service Multi-Point Inspection.
create table if not exists loyalty_ledger (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  job_id uuid references jobs(id) on delete set null,
  kind text not null check (kind in ('earn', 'reverse_earn', 'redeem', 'refund_redeem')),
  points integer not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists loyalty_ledger_user_idx on loyalty_ledger (user_id, created_at desc);
-- Each job can earn points once, have them reversed once, be redeemed once, and be refunded once.
create unique index if not exists loyalty_ledger_job_kind_idx on loyalty_ledger (job_id, kind) where job_id is not null;

-- Reward visits: the customer pays $0 with points; Zippy funds the mechanic's normal payout.
alter table jobs add column if not exists reward_kind text not null default '';
alter table jobs add column if not exists reward_points integer not null default 0;
alter table jobs add column if not exists reward_value_cents integer not null default 0;

-- Let every mechanic who does oil changes or diagnostics also take multi-point inspections.
update mechanic_profiles
set skills = skills || '["multipoint"]'::jsonb
where jsonb_typeof(skills) = 'array'
  and not (skills @> '["multipoint"]'::jsonb)
  and (skills @> '["oil"]'::jsonb or skills @> '["diagnostics"]'::jsonb or skills @> '["other"]'::jsonb);

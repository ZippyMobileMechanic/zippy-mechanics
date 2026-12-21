-- Track when the owner has paid a mechanic their share of a confirmed-paid job.
alter table jobs add column if not exists payout_paid_at timestamptz;
alter table jobs add column if not exists payout_paid_by uuid references users(id) on delete set null;

-- Move existing visit jobs that were quoted at the old 15% fee to the new 25% owner fee.
-- The fee is 25% of the full job value (customer total plus any membership-covered labor).
update jobs
set platform_fee_cents = round((quote_total_cents + labor_covered_cents) * 0.25),
    mechanic_payout_cents = (quote_total_cents + labor_covered_cents)
      - round((quote_total_cents + labor_covered_cents) * 0.25)
where payout_paid_at is null;

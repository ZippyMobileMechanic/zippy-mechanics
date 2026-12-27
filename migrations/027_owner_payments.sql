-- All payments go to Zippy (the owner). Mechanics never collect payment; the owner pays mechanics.
-- Zelle / Cash App payments the payer reports as sent wait as *_pending until the owner confirms receipt.
-- Card payments go through Stripe Checkout on the owner's Stripe account (enabled by env vars).

alter table jobs add column if not exists payment_reported_at timestamptz;
alter table jobs add column if not exists payment_confirmed_at timestamptz;
alter table jobs add column if not exists payment_confirmed_by uuid references users(id) on delete set null;
alter table jobs add column if not exists stripe_checkout_session_id text not null default '';

-- How and when the owner paid a mechanic their share.
alter table jobs add column if not exists payout_method text not null default '';
alter table jobs add column if not exists payout_note text not null default '';
alter table mechanic_bonuses add column if not exists paid_method text not null default '';
alter table mechanic_bonuses add column if not exists paid_note text not null default '';

-- Replace the old Zelle address in stored job history notes.
update job_events
set note = replace(note, 'oneman' || 'movertransport@gmail.com', 'zippymobilemechanicowner@gmail.com')
where note ilike '%' || 'oneman' || 'movertransport@gmail.com' || '%';

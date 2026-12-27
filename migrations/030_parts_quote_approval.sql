-- Service mode parts quote: the mechanic sends the parts quote to the customer (customer, dealership, fleet or insurer),
-- who approves it and pays Zippy before the mechanic buys parts. The mechanic is reimbursed the part cost in full;
-- the parts markup is split by the mechanic's payout tier, like labor. Idempotent.

alter table job_service_mode add column if not exists quote_status text not null default '';
alter table job_service_mode add column if not exists quote_sent_at timestamptz;
alter table job_service_mode add column if not exists quote_decided_at timestamptz;
alter table job_service_mode add column if not exists quote_decline_note text not null default '';
alter table job_service_mode add column if not exists quote_revision integer not null default 0;
-- Parts payment to Zippy: unpaid, zelle_pending, cashapp_pending, zelle_paid, cashapp_paid, stripe_paid.
alter table job_service_mode add column if not exists parts_payment_status text not null default 'unpaid';
alter table job_service_mode add column if not exists parts_payment_provider text not null default '';
alter table job_service_mode add column if not exists parts_payment_reference text not null default '';
alter table job_service_mode add column if not exists parts_payment_reported_at timestamptz;
alter table job_service_mode add column if not exists parts_paid_at timestamptz;
alter table job_service_mode add column if not exists parts_paid_confirmed_by uuid references users(id) on delete set null;
alter table job_service_mode add column if not exists parts_stripe_session_id text not null default '';
-- Snapshot of the quote as sent (customer prices only are shown to the customer).
alter table job_service_mode add column if not exists quote_customer_cents integer not null default 0;
alter table job_service_mode add column if not exists quote_cost_cents integer not null default 0;

create index if not exists job_service_mode_parts_payment_idx on job_service_mode (parts_payment_status);

-- Cost of the paid Service mode parts (reimbursed 100% to the mechanic). The markup is service_parts_cents - this.
alter table jobs add column if not exists service_parts_cost_cents integer not null default 0;

-- Any Service mode parts saved before this change were added to the job total without customer approval.
-- Production has none; locally, move them back out of the total and treat them as an unsent draft.
update jobs set quote_total_cents = coalesce(service_base_total_cents, quote_total_cents), service_parts_cents = 0, service_parts_cost_cents = 0
 where service_parts_cents > 0
   and id in (select job_id from job_service_mode where quote_status = '');
update job_service_mode set quote_status = 'draft', parts_finalized_at = parts_finalized_at
 where quote_status = '' and parts_finalized_at is not null;

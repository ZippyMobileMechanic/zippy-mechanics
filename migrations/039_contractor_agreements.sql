-- Independent Contractor Agreement signatures and agreement email log.
-- Contractors (mechanics, key programming techs, tow partners) sign the current agreement version in the app.
-- Until an approved contractor has signed the current version, they cannot accept jobs.
-- Idempotent.

create table if not exists contractor_agreement_signatures (
  id uuid primary key default gen_random_uuid(),
  mechanic_id uuid not null references users(id) on delete cascade,
  agreement_version text not null,
  signed_name text not null,
  signed_at timestamptz not null default now(),
  ip_address text not null default '',
  user_agent text not null default ''
);

create unique index if not exists contractor_agreement_signatures_once_idx
  on contractor_agreement_signatures (mechanic_id, agreement_version);
create index if not exists contractor_agreement_signatures_mechanic_idx
  on contractor_agreement_signatures (mechanic_id, signed_at desc);

-- Every agreement email the app tried to send (on approval or "Resend agreement").
create table if not exists contractor_agreement_emails (
  id uuid primary key default gen_random_uuid(),
  mechanic_id uuid not null references users(id) on delete cascade,
  to_email text not null,
  agreement_version text not null,
  reason text not null default 'approved',
  -- sent | not_configured | failed
  status text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists contractor_agreement_emails_mechanic_idx
  on contractor_agreement_emails (mechanic_id, created_at desc);

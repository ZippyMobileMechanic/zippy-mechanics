-- Paid advertising orders from /advertise.
-- Companies pick a plan (dealership, insurance, fleet, tow) and a billing period (monthly or yearly),
-- check out, and pay by scanning the "Scan to pay" QR with the order number in the payment note.
-- After checkout they upload a company logo (stored here in the database) and a website URL.
-- status 'awaiting_payment': checked out, not yet paid.
-- status 'paid': the owner tapped "Mark paid" on /admin; paid_at and expires_at are set.
--   The ad shows on the home page while paid, not taken down, not expired, and a logo and website are saved.
-- status 'taken_down': the owner tapped "Take down".
-- Idempotent.

create table if not exists ad_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  plan text not null check (plan in ('dealership', 'insurance', 'fleet', 'tow')),
  billing text not null check (billing in ('monthly', 'yearly')),
  amount_cents integer not null check (amount_cents > 0),
  company text not null,
  contact_name text not null,
  email text not null,
  phone text not null default '',
  status text not null default 'awaiting_payment' check (status in ('awaiting_payment', 'paid', 'taken_down')),
  website_url text not null default '',
  logo_mime text not null default '',
  logo_bytes integer not null default 0,
  logo_data bytea,
  logo_updated_at timestamptz,
  paid_at timestamptz,
  expires_at timestamptz,
  taken_down_at timestamptz,
  ip_hash text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ad_orders_created_idx on ad_orders (created_at desc);
create index if not exists ad_orders_live_idx on ad_orders (status, expires_at);
create index if not exists ad_orders_ip_idx on ad_orders (ip_hash, created_at desc);

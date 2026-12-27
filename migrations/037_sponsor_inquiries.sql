-- Advertising / sponsorship inquiries sent from the public /advertise form.
-- Idempotent.

create table if not exists sponsor_inquiries (
  id uuid primary key default gen_random_uuid(),
  company text not null,
  contact_name text not null,
  email text not null,
  phone text not null default '',
  message text not null,
  status text not null default 'new' check (status in ('new', 'closed')),
  -- Hashed client IP, only used to rate-limit spam.
  ip_hash text not null default '',
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create index if not exists sponsor_inquiries_created_idx on sponsor_inquiries (created_at desc);
create index if not exists sponsor_inquiries_ip_idx on sponsor_inquiries (ip_hash, created_at desc);

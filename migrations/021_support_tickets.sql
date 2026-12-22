-- Support tickets sent from the public /support form.
create table if not exists support_tickets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null default '',
  topic text not null check (topic in ('Booking', 'Payment', 'Mechanic account', 'App problem', 'Other')),
  message text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  -- Hashed client IP, only used to rate-limit spam.
  ip_hash text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);

create index if not exists support_tickets_created_idx on support_tickets (created_at desc);
create index if not exists support_tickets_ip_idx on support_tickets (ip_hash, created_at desc);

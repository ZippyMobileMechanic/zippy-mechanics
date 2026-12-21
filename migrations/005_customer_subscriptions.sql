create table if not exists customer_subscriptions (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  status text not null check (status in ('active', 'expired', 'cancelled')),
  price_cents integer not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  payment_provider text not null default '',
  payment_reference text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists customer_subscriptions_user_idx
  on customer_subscriptions (user_id, ends_at desc);

alter table jobs add column if not exists labor_covered_cents integer not null default 0;

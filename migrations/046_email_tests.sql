-- One-time verification emails. The unauthenticated initial check can send only once.
create table if not exists email_test_claims (
  id text primary key,
  status text not null default 'claimed',
  detail text not null default '',
  created_at timestamptz not null default now()
);

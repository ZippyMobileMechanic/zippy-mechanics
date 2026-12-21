alter table mechanic_profiles add column if not exists stripe_account_id text not null default '';
alter table mechanic_profiles add column if not exists stripe_charges_enabled boolean not null default false;
alter table mechanic_profiles add column if not exists background_consent_at timestamptz;
alter table mechanic_profiles add column if not exists background_provider text not null default '';
alter table mechanic_profiles add column if not exists background_reference text not null default '';
alter table mechanic_profiles add column if not exists background_invitation_url text not null default '';

alter table jobs add column if not exists payment_provider text not null default 'mock';
alter table jobs add column if not exists stripe_payment_intent_id text not null default '';
alter table jobs add column if not exists card_last4 text not null default '';

create table if not exists notifications (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  title text not null,
  body text not null,
  url text not null default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_id_idx on notifications (user_id, created_at desc);

create table if not exists push_subscriptions (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

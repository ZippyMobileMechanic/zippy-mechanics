create table if not exists native_push_tokens (
  id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  platform text not null check (platform in ('ios', 'android', 'web')),
  token text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists native_push_tokens_user_id_idx on native_push_tokens (user_id);

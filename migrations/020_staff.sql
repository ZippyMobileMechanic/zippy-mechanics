-- Owner staff: Account Managers, Sales Managers and Admins who sign in with a phone number.
alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (role in ('customer', 'mechanic', 'admin', 'dealership', 'fleet', 'insurer', 'staff'));

create table if not exists staff_members (
  user_id uuid primary key references users(id) on delete cascade,
  name text not null,
  -- US phone normalized to 10 digits.
  phone text not null unique check (phone ~ '^[0-9]{10}$'),
  staff_role text not null check (staff_role in ('account_manager', 'sales_manager', 'admin')),
  -- invited: setup link not used yet; active; deactivated: cannot sign in.
  status text not null default 'invited' check (status in ('invited', 'active', 'deactivated')),
  setup_token_hash text,
  setup_expires_at timestamptz,
  password_set boolean not null default false,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists staff_members_setup_token_idx on staff_members (setup_token_hash);

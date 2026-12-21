alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (role in ('customer', 'mechanic', 'admin', 'dealership'));

create table if not exists dealership_profiles (
  user_id uuid primary key references users(id) on delete cascade,
  dealership_name text not null,
  contact_name text not null,
  city text not null,
  lat double precision not null,
  lng double precision not null,
  address text not null default '',
  created_at timestamptz not null default now()
);

alter table jobs add column if not exists requester_kind text not null default 'customer';
alter table jobs add column if not exists stock_number text not null default '';
alter table jobs add column if not exists dealership_name text not null default '';

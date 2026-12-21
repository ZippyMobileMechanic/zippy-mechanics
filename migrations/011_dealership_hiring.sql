-- Dealership "Hire a Full-Time Mechanic" staffing requests. No online price; the owner follows up with a quote.
create table if not exists dealership_hire_requests (
  id uuid primary key,
  dealership_id uuid not null references users(id) on delete cascade,
  dealership_name text not null,
  location text not null,
  contact_name text not null,
  contact_email text not null default '',
  contact_phone text not null default '',
  schedule text not null,
  start_date date,
  mechanics_needed integer not null default 1,
  skills text not null default '',
  pay_range text not null default '',
  notes text not null default '',
  status text not null default 'new' check (status in ('new', 'contacted', 'matched', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists dealership_hire_requests_dealer_idx on dealership_hire_requests (dealership_id);

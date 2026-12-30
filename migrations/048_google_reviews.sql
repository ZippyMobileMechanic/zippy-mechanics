-- Real reviews copied by the owner from the Zippy Google Business profile.
create table if not exists google_reviews (
  id uuid primary key default gen_random_uuid(),
  reviewer_name text not null,
  rating integer not null check (rating between 1 and 5),
  review_text text not null default '',
  review_date date not null,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

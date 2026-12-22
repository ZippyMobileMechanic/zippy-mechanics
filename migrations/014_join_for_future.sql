-- Free customer accounts created with "Join for free" (don't need service now, will need it later).
alter table users add column if not exists joined_for_future boolean not null default false;

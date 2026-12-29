-- Engine and transmission rebuild / replacement: booked as an in-person quote visit with no price.
-- Existing bookings are left unchanged.
alter table jobs add column if not exists is_in_person_quote boolean not null default false;
alter table jobs add column if not exists in_person_quote_status text not null default '';
alter table jobs add column if not exists in_person_quote_note text not null default '';
alter table jobs add column if not exists in_person_quote_revision integer not null default 0;

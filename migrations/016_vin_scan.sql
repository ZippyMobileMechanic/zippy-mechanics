-- Onsite VIN scan: before starting work, the mechanic scans the vehicle's VIN barcode.
-- The VIN is decoded (NHTSA vPIC) for year, make, model, trim and engine, and confirmed by the mechanic.
alter table jobs add column if not exists scanned_vin text not null default '';
alter table jobs add column if not exists scanned_vin_year text not null default '';
alter table jobs add column if not exists scanned_vin_make text not null default '';
alter table jobs add column if not exists scanned_vin_model text not null default '';
alter table jobs add column if not exists scanned_vin_trim text not null default '';
alter table jobs add column if not exists scanned_vin_engine text not null default '';
alter table jobs add column if not exists vin_scanned_at timestamptz;
alter table jobs add column if not exists vin_scanned_by uuid references users(id) on delete set null;
-- 'scan' (camera barcode) or 'manual' (typed only because the camera or barcode failed).
alter table jobs add column if not exists vin_entry_method text not null default '';
alter table jobs add column if not exists vin_check_digit_ok boolean;
alter table jobs add column if not exists vin_decoded boolean not null default false;
-- Set when the decoded vehicle differs from the vehicle the requester booked. Recorded only; work is not blocked.
alter table jobs add column if not exists vin_mismatch boolean not null default false;
alter table jobs add column if not exists vin_mismatch_note text not null default '';

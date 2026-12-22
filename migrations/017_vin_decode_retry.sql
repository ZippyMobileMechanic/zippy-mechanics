-- VIN decode retry: when a VIN was confirmed while the NHTSA lookup was down, remember the last
-- decode attempt (throttle retries to once per 10 minutes per job) and where the saved year/make came from.
alter table jobs add column if not exists vin_decode_attempted_at timestamptz;
-- 'nhtsa' (full decode), 'offline' (year/make read from the VIN itself), 'none', or '' (confirmed before this column existed).
alter table jobs add column if not exists vin_decode_source text not null default '';
create index if not exists jobs_vin_pending_decode_idx on jobs (vin_decode_attempted_at) where scanned_vin <> '' and not vin_decoded;

import { sql } from "./db";
import type { JobRow } from "./jobs";
import { decodedVehicleLabel, vehicleMismatch } from "./vin";
import { decodeVinForRetry, offlineDecode } from "./vin-decode";

const RETRY_INTERVAL_SQL = "interval '10 minutes'";

type PendingRow = Pick<
  JobRow,
  "id" | "scanned_vin" | "vehicle_year" | "vehicle_make" | "vehicle_model" | "vin"
>;

/**
 * Claim one decode attempt for a job whose VIN was confirmed but never decoded by NHTSA.
 * The claim is atomic, so concurrent page loads can't both call NHTSA, and it enforces the 10 minute throttle.
 */
async function claim(jobId: string): Promise<PendingRow | null> {
  const rows = await sql<PendingRow>(
    `update jobs set vin_decode_attempted_at = now()
     where id = $1 and scanned_vin <> '' and not vin_decoded
       and (vin_decode_attempted_at is null or vin_decode_attempted_at < now() - ${RETRY_INTERVAL_SQL})
     returning id, scanned_vin, vehicle_year, vehicle_make, vehicle_model, vin`,
    [jobId],
  );
  return rows[0] ?? null;
}

/** Try NHTSA again for one claimed job. Returns true when the VIN was decoded and saved. Never throws. */
async function attempt(row: PendingRow): Promise<boolean> {
  try {
    const outcome = await decodeVinForRetry(row.scanned_vin, {
      year: row.vehicle_year,
      make: row.vehicle_make,
      model: row.vehicle_model,
      vin: row.vin,
    });
    if (!outcome.ok) {
      // Still down. VINs confirmed before the offline decoder existed have no year/make; fill them in from the VIN itself.
      const off = offlineDecode(row.scanned_vin, { year: row.vehicle_year, make: row.vehicle_make, model: row.vehicle_model, vin: row.vin });
      if (off.source === "offline") {
        await sql(
          `update jobs set scanned_vin_year = $3, scanned_vin_make = $4, vin_decode_source = 'offline',
             vin_mismatch = $5, vin_mismatch_note = $6, updated_at = now()
           where id = $1 and scanned_vin = $2 and not vin_decoded and scanned_vin_year = '' and scanned_vin_make = ''`,
          [row.id, row.scanned_vin, off.year, off.make, off.mismatch, off.mismatchNote],
        );
      }
      return false; // Try NHTSA again after the throttle.
    }
    const { year, make, model, trim, engine } = outcome.fields;
    if (!(year || make || model)) {
      // NHTSA answered but has no details for this VIN. Keep the offline year/make and retry later (throttled).
      return false;
    }
    const note = vehicleMismatch(
      { year: row.vehicle_year, make: row.vehicle_make, model: row.vehicle_model, vin: row.vin },
      { year, make, model },
      row.scanned_vin,
    );
    const updated = await sql<{ id: string }>(
      `update jobs set scanned_vin_year = $3, scanned_vin_make = $4, scanned_vin_model = $5, scanned_vin_trim = $6,
         scanned_vin_engine = $7, vin_decoded = true, vin_decode_source = 'nhtsa',
         vin_mismatch = $8, vin_mismatch_note = $9, updated_at = now()
       where id = $1 and scanned_vin = $2 and not vin_decoded
       returning id`,
      [row.id, row.scanned_vin, year, make, model, trim, engine, note !== "", note],
    );
    if (updated.length) {
      const label = decodedVehicleLabel({ year, make, model, trim });
      await sql(
        "insert into job_events (id, job_id, status, note, actor_id) values ($1, $2, $3, $4, null)",
        [crypto.randomUUID(), row.id, "vin_decoded", `VIN ${row.scanned_vin} decoded after the lookup service came back: ${label}` + (note ? ` · VEHICLE MISMATCH: ${note}` : "")],
      ).catch(() => undefined);
    }
    return updated.length > 0;
  } catch {
    return false;
  }
}

/**
 * When a confirmed VIN has no decoded vehicle details yet, retry the NHTSA decode (at most once per 10 minutes per job).
 * Called when a job is loaded. Returns the job unchanged when nothing was retried.
 */
export async function retryPendingVinDecode<T extends { id: string; scanned_vin?: string; vin_decoded?: boolean }>(job: T): Promise<T> {
  if (!job.scanned_vin || job.vin_decoded) return job;
  try {
    const row = await claim(job.id);
    if (!row) return job;
    await attempt(row);
    const fresh = await sql<T>("select * from jobs where id = $1", [job.id]);
    return fresh[0] ? { ...job, ...fresh[0] } : job;
  } catch {
    return job;
  }
}

/** Lightweight sweep for the admin overview: retry up to `limit` pending VIN decodes that are due. Never throws. */
export async function sweepPendingVinDecodes(limit = 3): Promise<number> {
  let decoded = 0;
  try {
    const due = await sql<{ id: string }>(
      `select id from jobs
       where scanned_vin <> '' and not vin_decoded
         and (vin_decode_attempted_at is null or vin_decode_attempted_at < now() - ${RETRY_INTERVAL_SQL})
       order by vin_scanned_at desc nulls last
       limit $1`,
      [limit],
    );
    for (const { id } of due) {
      const row = await claim(id);
      if (row && (await attempt(row))) decoded++;
    }
  } catch {
    // Never block the overview.
  }
  return decoded;
}

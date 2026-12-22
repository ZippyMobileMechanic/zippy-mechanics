import { vehicleMismatch, type BookedVehicle } from "./vin";
import { decodeVinOffline } from "./vin-offline";

/** Where the saved year/make came from. */
export type VinDecodeSource = "nhtsa" | "offline" | "none";

export type VinDecode = {
  vin: string;
  decoded: boolean;
  /** True when NHTSA could not be reached or failed; the caller may save offline year/make instead. */
  unavailable: boolean;
  source: VinDecodeSource;
  year: string;
  make: string;
  model: string;
  trim: string;
  engine: string;
  mismatch: boolean;
  mismatchNote: string;
  decodeError: string;
};

function titleCase(value: string): string {
  // NHTSA returns upper case ("HONDA", "CR-V"); keep short/hyphenated model codes, title-case plain words.
  return value
    .split(" ")
    .map((w) => (w.length > 3 && /^[A-Z]+$/.test(w) ? w[0] + w.slice(1).toLowerCase() : w))
    .join(" ");
}

function vpicBase(): string {
  // Overridable only for local testing (e.g. to simulate the NHTSA outage).
  return (process.env.VPIC_BASE_URL?.trim() || "https://vpic.nhtsa.dot.gov/api/vehicles").replace(/\/+$/, "");
}

type NhtsaOutcome =
  | { ok: true; fields: { year: string; make: string; model: string; trim: string; engine: string } }
  | { ok: false; unavailable: boolean; error: string };

async function fetchNhtsa(vin: string, timeoutMs: number): Promise<NhtsaOutcome> {
  try {
    const res = await fetch(`${vpicBase()}/DecodeVinValues/${encodeURIComponent(vin)}?format=json`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, unavailable: true, error: "The VIN lookup service is unavailable right now." };
    let data: { Results?: Record<string, string>[] };
    try {
      data = (await res.json()) as { Results?: Record<string, string>[] };
    } catch {
      // Maintenance pages can come back as HTML with a 200 status.
      return { ok: false, unavailable: true, error: "The VIN lookup service is unavailable right now." };
    }
    const r = data.Results?.[0] ?? {};
    const engineParts = [
      r.DisplacementL ? `${Number(r.DisplacementL).toFixed(1)}L` : "",
      r.EngineCylinders ? `${r.EngineCylinders}-cyl` : "",
      (r.EngineModel ?? "").trim(),
      (r.FuelTypePrimary ?? "").trim() && !/gasoline/i.test(r.FuelTypePrimary) ? r.FuelTypePrimary.trim() : "",
    ].filter(Boolean);
    return {
      ok: true,
      fields: {
        year: (r.ModelYear ?? "").trim(),
        make: titleCase((r.Make ?? "").trim()),
        model: (r.Model ?? "").trim(),
        trim: (r.Trim ?? "").trim() || (r.Series ?? "").trim(),
        engine: engineParts.join(" "),
      },
    };
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return { ok: false, unavailable: true, error: timedOut ? "The VIN lookup timed out." : "The VIN lookup is unavailable right now." };
  }
}

/** Offline year/make for a VIN, with a year/make-only mismatch check against the booked vehicle. */
export function offlineDecode(vin: string, booked: BookedVehicle): VinDecode {
  const off = decodeVinOffline(vin);
  const hasAny = Boolean(off.year || off.make);
  // Model is unknown offline, so only year, make and the booked VIN are compared.
  const note = vehicleMismatch(booked, { year: off.year, make: off.make, model: "" }, vin);
  return {
    vin,
    decoded: false,
    unavailable: true,
    source: hasAny ? "offline" : "none",
    year: off.year,
    make: off.make,
    model: "",
    trim: "",
    engine: "",
    mismatch: note !== "",
    mismatchNote: note,
    decodeError: "The VIN lookup service is unavailable right now.",
  };
}

/**
 * Decode a VIN with the free NHTSA vPIC API (server-side, with a timeout). Never throws.
 * When NHTSA is down, falls back to the offline year/make decoder (source "offline").
 */
export async function decodeVin(vin: string, booked: BookedVehicle, timeoutMs = 8000): Promise<VinDecode> {
  const outcome = await fetchNhtsa(vin, timeoutMs);
  if (!outcome.ok) {
    const off = offlineDecode(vin, booked);
    return { ...off, decodeError: outcome.error };
  }
  const { year, make, model, trim, engine } = outcome.fields;
  const decoded = Boolean(year || make || model);
  const note = decoded ? vehicleMismatch(booked, { year, make, model }, vin) : "";
  return {
    vin,
    decoded,
    unavailable: false,
    source: decoded ? "nhtsa" : "none",
    year,
    make,
    model,
    trim,
    engine,
    mismatch: note !== "",
    mismatchNote: note,
    decodeError: decoded ? "" : "The VIN lookup did not return vehicle details.",
  };
}

/** Like decodeVin, but reports NHTSA being unavailable separately so retries keep earlier offline fields. */
export async function decodeVinForRetry(vin: string, booked: BookedVehicle, timeoutMs = 6000) {
  return fetchNhtsa(vin, timeoutMs);
}

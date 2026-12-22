import { vehicleMismatch, type BookedVehicle } from "./vin";

export type VinDecode = {
  vin: string;
  decoded: boolean;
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

/** Decode a VIN with the free NHTSA vPIC API (server-side, with a timeout). Never throws. */
export async function decodeVin(vin: string, booked: BookedVehicle, timeoutMs = 8000): Promise<VinDecode> {
  const base: VinDecode = { vin, decoded: false, year: "", make: "", model: "", trim: "", engine: "", mismatch: false, mismatchNote: "", decodeError: "" };
  try {
    const res = await fetch(`https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${encodeURIComponent(vin)}?format=json`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return { ...base, decodeError: "The VIN lookup service is unavailable right now." };
    const data = (await res.json()) as { Results?: Record<string, string>[] };
    const r = data.Results?.[0] ?? {};
    const year = (r.ModelYear ?? "").trim();
    const make = titleCase((r.Make ?? "").trim());
    const model = (r.Model ?? "").trim();
    const trim = (r.Trim ?? "").trim() || (r.Series ?? "").trim();
    const engineParts = [
      r.DisplacementL ? `${Number(r.DisplacementL).toFixed(1)}L` : "",
      r.EngineCylinders ? `${r.EngineCylinders}-cyl` : "",
      (r.EngineModel ?? "").trim(),
      (r.FuelTypePrimary ?? "").trim() && !/gasoline/i.test(r.FuelTypePrimary) ? r.FuelTypePrimary.trim() : "",
    ].filter(Boolean);
    const decoded = Boolean(year || make || model);
    const note = decoded ? vehicleMismatch(booked, { year, make, model }, vin) : "";
    return {
      vin,
      decoded,
      year,
      make,
      model,
      trim,
      engine: engineParts.join(" "),
      mismatch: note !== "",
      mismatchNote: note,
      decodeError: decoded ? "" : "The VIN lookup did not return vehicle details.",
    };
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return { ...base, decodeError: timedOut ? "The VIN lookup timed out." : "The VIN lookup is unavailable right now." };
  }
}

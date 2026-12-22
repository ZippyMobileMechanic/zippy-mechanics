// VIN cleaning, validation and check-digit logic. Shared by the scanner UI and the server routes.

const VIN_CHARS = /^[A-HJ-NPR-Z0-9]{17}$/;

/**
 * Clean a raw barcode value or typed VIN:
 * uppercase, drop spaces/dashes/asterisks and other non-alphanumerics,
 * and strip the leading "I" import prefix that some VIN stickers encode.
 */
export function cleanVin(raw: string): string {
  let v = String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  // Some door-jamb / windshield barcodes start with "I" (Import). VINs never contain I, so a leading I is a prefix.
  while (v.length > 17 && v.startsWith("I")) v = v.slice(1);
  return v;
}

export type VinCheck = {
  vin: string;
  valid: boolean;
  checkDigitOk: boolean;
  error: string;
};

const TRANSLIT: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

/** North American check digit (position 9). Returns the expected character. */
export function expectedCheckDigit(vin: string): string {
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const c = vin[i];
    const value = /[0-9]/.test(c) ? Number(c) : TRANSLIT[c] ?? 0;
    sum += value * WEIGHTS[i];
  }
  const r = sum % 11;
  return r === 10 ? "X" : String(r);
}

export function checkDigitOk(vin: string): boolean {
  return vin.length === 17 && vin[8] === expectedCheckDigit(vin);
}

/** Validate a cleaned or raw VIN. Format errors block; a failed check digit is only a warning. */
export function validateVin(raw: string): VinCheck {
  const vin = cleanVin(raw);
  if (vin.length !== 17) {
    return { vin, valid: false, checkDigitOk: false, error: `A VIN has 17 characters (read ${vin.length}).` };
  }
  if (!VIN_CHARS.test(vin)) {
    return { vin, valid: false, checkDigitOk: false, error: "A VIN never contains the letters I, O or Q." };
  }
  return { vin, valid: true, checkDigitOk: checkDigitOk(vin), error: "" };
}

/** Loose compare for year/make/model text ("CR-V" vs "CRV", "Honda" vs "HONDA"). */
export function normalizeVehicleText(value: string | number | null | undefined): string {
  return String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export type BookedVehicle = { year: string | number | null; make: string; model: string; vin?: string };
export type DecodedVehicle = { year: string; make: string; model: string };

/** Describe how the decoded vehicle differs from what was booked. Empty string means no mismatch. */
export function vehicleMismatch(booked: BookedVehicle, decoded: DecodedVehicle, scannedVin: string): string {
  const diffs: string[] = [];
  const by = normalizeVehicleText(booked.year);
  const dy = normalizeVehicleText(decoded.year);
  const bm = normalizeVehicleText(booked.make);
  const dm = normalizeVehicleText(decoded.make);
  const bmo = normalizeVehicleText(booked.model);
  const dmo = normalizeVehicleText(decoded.model);
  if (dy && by && dy !== by) diffs.push(`year ${decoded.year} vs booked ${booked.year}`);
  if (dm && bm && dm !== bm && !dm.includes(bm) && !bm.includes(dm)) diffs.push(`make ${decoded.make} vs booked ${booked.make}`);
  if (dmo && bmo && dmo !== bmo && !dmo.includes(bmo) && !bmo.includes(dmo)) diffs.push(`model ${decoded.model} vs booked ${booked.model}`);
  const bookedVin = cleanVin(booked.vin ?? "");
  if (bookedVin.length === 17 && bookedVin !== scannedVin) diffs.push(`VIN ${scannedVin} vs booked VIN ${bookedVin}`);
  return diffs.join("; ");
}

export function decodedVehicleLabel(v: { year?: string; make?: string; model?: string; trim?: string }): string {
  return [v.year, v.make, v.model, v.trim].filter(Boolean).join(" ");
}

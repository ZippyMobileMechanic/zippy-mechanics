// Offline VIN decoding used when the NHTSA vPIC lookup is unavailable:
// model year from position 10 (30-year cycle resolved with position 7) and make from the WMI (first 3 characters).

const YEAR_CODES = "ABCDEFGHJKLMNPRSTVWXY123456789";

/**
 * Model year from VIN position 10.
 * 30-year cycle: for cars and light trucks, a letter in position 7 means 2010-2039 and a digit means 1980-2009.
 * Returns "" if position 10 is not a valid year code.
 */
export function vinModelYear(vin: string): string {
  const code = vin[9] ?? "";
  const idx = YEAR_CODES.indexOf(code);
  if (idx < 0) return "";
  const pos7 = vin[6] ?? "";
  const secondCycle = /[A-Z]/.test(pos7);
  return String((secondCycle ? 2010 : 1980) + idx);
}

// Compact table of common WMIs for major makes sold in the US. Grouped by make.
const WMI_GROUPS: Record<string, string[]> = {
  Honda: ["1HG", "2HG", "3HG", "JHM", "SHH", "19X", "2HG", "5J6", "2HK", "5FN", "5J8", "7FA", "5KB", "JH4"],
  Acura: ["19U", "2HH", "5J8", "JH4", "5FR"],
  Toyota: ["1NX", "2T1", "4T1", "5YF", "JT2", "JTD", "JT3", "JTM", "2T3", "5TD", "4T3", "JTE", "5TF", "3TM", "5TB", "JTJ", "JTH", "4T4", "5Y2", "2T2", "JT6"],
  Lexus: ["JTH", "JTJ", "2T2", "58A"],
  Ford: ["1FA", "1FB", "1FC", "1FD", "1FM", "1FT", "1ZV", "2FA", "2FB", "2FM", "2FT", "3FA", "3FE", "3FM", "WF0", "NM0", "1LN", "5LM", "1LNH"],
  Lincoln: ["1LN", "2LM", "3LN", "5LM", "1LNH"],
  Chevrolet: ["1G1", "1GC", "1GN", "2G1", "3G1", "1GB", "2GN", "3GN", "KL1", "KL7", "3GC", "1GA"],
  GMC: ["1GT", "1GK", "2GT", "3GT", "1GD"],
  Cadillac: ["1G6", "1GY", "3GY"],
  Buick: ["1G4", "2G4", "3G4", "5GA", "KL4"],
  Chrysler: ["1C3", "2C3", "3C4", "2C4", "1C4", "3C3", "2A4", "1C8", "2C8"],
  Dodge: ["1B3", "2B3", "1D3", "2D3", "1D7", "3D7", "1D4", "1D8", "2D4", "3D4", "3D3", "WD0", "WD2", "2B7"],
  Jeep: ["1J4", "1J8", "1C4", "3C4"],
  Ram: ["1C6", "3C6", "3C7"],
  Nissan: ["1N4", "1N6", "JN1", "JN8", "3N1", "5N1", "1N4AL", "3N6"],
  Infiniti: ["JNK", "JNR", "5N3", "JN1CV"],
  Hyundai: ["KMH", "5NP", "5NM", "KM8", "5NT"],
  Kia: ["KNA", "KND", "5XX", "3KP", "5XY", "KNM"],
  Genesis: ["KMT", "KMUH"],
  Volkswagen: ["3VW", "1VW", "WVW", "WVG", "1V2", "WV1", "WV2", "3VV", "1VV"],
  Audi: ["WAU", "WA1", "TRU", "WUA"],
  BMW: ["WBA", "WBS", "WBY", "5UX", "5YM", "4US", "WBX", "3MW", "5UM", "WB1"],
  "Mercedes-Benz": ["WDD", "WDC", "4JG", "WD3", "WDB", "WD4", "W1K", "W1N", "W1V", "55S"],
  Subaru: ["JF1", "JF2", "4S3", "4S4"],
  Mazda: ["JM1", "JM3", "1YV", "4F2", "3MZ"],
  Mitsubishi: ["JA3", "JA4", "4A3", "4A4", "6MM", "ML3"],
  Volvo: ["YV1", "YV4", "7JR", "LVY"],
  Tesla: ["5YJ", "7SA", "7G2", "LRW", "XP7", "SFZ"],
  Porsche: ["WP0", "WP1"],
  "Land Rover": ["SAL"],
  Jaguar: ["SAJ", "SAD"],
  MINI: ["WMW"],
  Fiat: ["3C3", "ZFA", "3C6"],
  "Alfa Romeo": ["ZAR", "ZAS"],
  Maserati: ["ZAM", "ZN6"],
  Ferrari: ["ZFF"],
  Lamborghini: ["ZHW"],
  Bentley: ["SCB"],
  "Rolls-Royce": ["SCA"],
  "Aston Martin": ["SCF"],
  Lotus: ["SCC"],
  Smart: ["WME"],
  Suzuki: ["JS2", "JS3"],
  Isuzu: ["4S2", "JAL", "54D"],
  "Rivian": ["7FC", "7PD"],
  Lucid: ["50E"],
  Polestar: ["LPS"],
  Freightliner: ["1FU", "1FV", "3AK"],
};

// WMIs shared by several makes; resolved with the 4th-6th characters where that is reliable.
const AMBIGUOUS: Record<string, string[]> = {
  "5J8": ["Acura", "Honda"],
  JH4: ["Acura", "Honda"],
  JTH: ["Lexus", "Toyota"],
  JTJ: ["Lexus", "Toyota"],
  "2T2": ["Lexus", "Toyota"],
  "1LN": ["Lincoln", "Ford"],
  "5LM": ["Lincoln", "Ford"],
  "1C4": ["Jeep", "Chrysler"],
  "3C4": ["Jeep", "Chrysler", "Dodge"],
  "3C3": ["Chrysler", "Fiat"],
  "3C6": ["Ram", "Fiat"],
  JN1: ["Nissan", "Infiniti"],
};

function buildTable(): Map<string, string> {
  const table = new Map<string, string>();
  for (const [make, wmis] of Object.entries(WMI_GROUPS)) {
    for (const w of wmis) {
      if (w.length !== 3) continue;
      if (!table.has(w)) table.set(w, make);
    }
  }
  return table;
}

const WMI_TABLE = buildTable();

/** Make from the WMI. Returns "" when unknown or ambiguous between makes. */
export function vinMake(vin: string): string {
  const wmi = vin.slice(0, 3);
  if (AMBIGUOUS[wmi]) {
    // Prefer the specific make only where a common pattern is known; otherwise leave it to NHTSA.
    const specific = disambiguate(vin);
    return specific;
  }
  return WMI_TABLE.get(wmi) ?? "";
}

function disambiguate(vin: string): string {
  const wmi = vin.slice(0, 3);
  const vds = vin.slice(3, 6);
  // Jeep models carry "J" as the first VDS character on shared Chrysler WMIs (e.g. 1C4RJ...).
  if ((wmi === "1C4" || wmi === "3C4") && vds[1] === "J") return "Jeep";
  return "";
}

export type OfflineVin = { year: string; make: string };

export function decodeVinOffline(vin: string): OfflineVin {
  return { year: vinModelYear(vin), make: vinMake(vin) };
}

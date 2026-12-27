import { findTown } from "./catalog";

export type ResolvedPlace = { lat: number; lng: number; label: string };

/**
 * Turn a typed location (Illinois town name, "Town, IL", or a 5-digit ZIP) into coordinates.
 * ZIP codes are looked up with the public Zippopotam.us service. Returns null when it can't be placed.
 */
export async function resolveIllinoisPlace(input: string): Promise<ResolvedPlace | null> {
  const raw = input.trim().slice(0, 120);
  if (!raw) return null;
  const zip = raw.match(/\b(\d{5})\b/)?.[1];
  if (zip) {
    try {
      const res = await fetch("https://api.zippopotam.us/us/" + zip, { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const data = (await res.json()) as { places?: { "place name"?: string; latitude?: string; longitude?: string; "state abbreviation"?: string }[] };
        const place = data.places?.[0];
        const lat = Number(place?.latitude);
        const lng = Number(place?.longitude);
        if (place && Number.isFinite(lat) && Number.isFinite(lng)) {
          return { lat, lng, label: raw };
        }
      }
    } catch {
      // fall through to town lookup
    }
  }
  const townName = raw.replace(/,?\s*(il|illinois)\.?$/i, "").trim();
  const town = findTown(townName);
  if (town) return { lat: town.lat, lng: town.lng, label: raw };
  // Other Illinois towns and street addresses: OpenStreetMap Nominatim.
  if (townName.length >= 3) {
    try {
      const q = new URLSearchParams({ q: raw + (/illinois|,\s*il\b/i.test(raw) ? "" : ", Illinois"), countrycodes: "us", format: "json", limit: "1" });
      const res = await fetch("https://nominatim.openstreetmap.org/search?" + q.toString(), {
        headers: { "User-Agent": "ZippyMechanics/1.0 (https://zippy-mechanics-z0kv.onrender.com)" },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const data = (await res.json()) as { lat?: string; lon?: string; display_name?: string }[];
        const hit = data[0];
        const lat = Number(hit?.lat);
        const lng = Number(hit?.lon);
        if (hit && Number.isFinite(lat) && Number.isFinite(lng) && /Illinois/i.test(hit.display_name ?? "")) return { lat, lng, label: raw };
      }
    } catch {
      // not found
    }
  }
  return null;
}

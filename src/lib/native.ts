"use client";

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}

export async function currentPosition(): Promise<{ lat: number; lng: number }> {
  if (isNativeApp()) {
    const { Geolocation } = await import("@capacitor/geolocation");
    const permission = await Geolocation.requestPermissions();
    if (permission.location !== "granted" && permission.coarseLocation !== "granted") {
      throw new Error("Location permission is needed to find mechanics near you.");
    }
    const position = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 12000 });
    return { lat: position.coords.latitude, lng: position.coords.longitude };
  }
  if (!navigator.geolocation) throw new Error("This device cannot share a location.");
  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error("Location permission is needed to find mechanics near you.")), {
      enableHighAccuracy: true,
      timeout: 12000,
    });
  });
  return { lat: position.coords.latitude, lng: position.coords.longitude };
}

export function nearestTown<T extends { name: string; lat: number; lng: number }>(
  towns: T[],
  lat: number,
  lng: number,
): T {
  return towns.reduce((best, town) => {
    const bestMiles = miles(lat, lng, best.lat, best.lng);
    const townMiles = miles(lat, lng, town.lat, town.lng);
    return townMiles < bestMiles ? town : best;
  });
}

function miles(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

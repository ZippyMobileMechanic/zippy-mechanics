/** Public store search links, prefilled with the vehicle and part name. No prices or stock are fetched. */

export type StoreLink = { store: string; url: string };

export function partsSearchQuery(vehicle: { year?: string; make?: string; model?: string; engine?: string }, part: string): string {
  // Engine strings like "1.8L 4-cyl R18A1": keep displacement and cylinder count, drop engine codes.
  const engine = (vehicle.engine ?? "")
    .split(/\s+/)
    .filter((w) => /^\d\.\dL$/i.test(w) || /^\d{1,2}-cyl$/i.test(w))
    .join(" ");
  return [vehicle.year, vehicle.make, vehicle.model, engine, part].map((s) => (s ?? "").trim()).filter(Boolean).join(" ");
}

export function storeLinks(query: string): StoreLink[] {
  const q = encodeURIComponent(query);
  const plus = encodeURIComponent(query).replace(/%20/g, "+");
  return [
    { store: "AutoZone", url: `https://www.autozone.com/searchresult?searchText=${q}` },
    { store: "O'Reilly Auto Parts", url: `https://www.oreillyauto.com/search?q=${plus}` },
    { store: "Advance Auto Parts", url: `https://shop.advanceautoparts.com/web/SearchResults?searchTerm=${plus}` },
    { store: "NAPA", url: `https://www.napaonline.com/en/search?text=${plus}` },
    { store: "Amazon", url: `https://www.amazon.com/s?k=${plus}` },
  ];
}

export function nearbyPartsStoresUrl(location: { lat?: number; lng?: number; label?: string }): string {
  const where = location.label?.trim()
    ? location.label.trim()
    : Number.isFinite(location.lat) && Number.isFinite(location.lng)
      ? `${location.lat},${location.lng}`
      : "";
  return `https://www.google.com/maps/search/${encodeURIComponent(`auto parts stores near ${where}`.trim())}`;
}

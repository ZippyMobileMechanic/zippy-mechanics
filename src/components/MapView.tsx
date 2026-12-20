"use client";

import { useEffect, useRef } from "react";

type Pin = { lat: number; lng: number; label: string; kind?: "you" | "mechanic" };

export function MapView({ pins }: { pins: Pin[] }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;
    async function draw() {
      const L = await import("leaflet");
      if (!ref.current || cancelled) return;
      map = L.map(ref.current, { zoomControl: false, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
      }).addTo(map);
      const bounds: [number, number][] = [];
      for (const pin of pins) {
        const color = pin.kind === "you" ? "#1b1714" : "#ff4f1f";
        L.circleMarker([pin.lat, pin.lng], {
          radius: pin.kind === "you" ? 9 : 8,
          color,
          fillColor: color,
          fillOpacity: 0.9,
        })
          .addTo(map)
          .bindPopup(pin.label);
        bounds.push([pin.lat, pin.lng]);
      }
      if (bounds.length === 1) map.setView(bounds[0], 12);
      else if (bounds.length > 1) map.fitBounds(bounds, { padding: [24, 24] });
      else map.setView([42.32, -87.95], 10);
    }
    void draw();
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [pins]);

  return <div className="map" ref={ref} />;
}

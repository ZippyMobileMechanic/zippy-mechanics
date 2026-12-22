"use client";

import { ILLINOIS_OUTLINE, ILLINOIS_PINGS, ILLINOIS_VIEWBOX } from "@/lib/illinois-map";

/**
 * Home page Illinois map with gold "ping" dots at Illinois cities.
 * The dots are a decorative illustration of the service area, not live mechanic locations,
 * so no counts or live/real-time claims are shown.
 */
export function IllinoisMap() {
  return (
    <section className="card stack illinois-section" id="illinois-map" style={{ marginTop: 22 }}>
      <h2>Mobile mechanics ready in your area</h2>
      <div className="illinois-map-wrap">
        <svg
          className="illinois-map"
          viewBox={ILLINOIS_VIEWBOX}
          role="img"
          aria-label="Map of Illinois with gold dots marking cities across the state"
        >
          <defs>
            <linearGradient id="illinois-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#232323" />
              <stop offset="1" stopColor="#121212" />
            </linearGradient>
            <linearGradient id="illinois-stroke" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#b8860b" />
              <stop offset="0.5" stopColor="#f5d76e" />
              <stop offset="1" stopColor="#d4af37" />
            </linearGradient>
            <filter id="illinois-glow" x="-10%" y="-10%" width="120%" height="120%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <path className="illinois-shape-glow" d={ILLINOIS_OUTLINE} />
          <path className="illinois-shape" d={ILLINOIS_OUTLINE} />
          {ILLINOIS_PINGS.map((ping, index) => {
            const delay = ((index * 0.37) % 3).toFixed(2);
            return (
              <g className="illinois-ping" key={ping.city} transform={`translate(${ping.x} ${ping.y})`}>
                <title>{ping.city}</title>
                <circle className="ping-ring" r="4" style={{ animationDelay: `${delay}s` }} />
                <circle className="ping-ring ping-ring-2" r="4" style={{ animationDelay: `${(Number(delay) + 1.5).toFixed(2)}s` }} />
                <circle className="ping-halo" r="6" style={{ animationDelay: `${delay}s` }} />
                <circle className="ping-core" r="3.2" style={{ animationDelay: `${delay}s` }} />
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

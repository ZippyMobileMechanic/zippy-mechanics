"use client";

import Link from "next/link";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/client";
import { KeyProgrammingBoxes, TowingBoxes } from "@/components/SpecialtyBoxes";

/**
 * Home page "Common services" tiles, in the order the owner asked for.
 * Customer repair tiles open booking with that service preselected (logged-out visitors
 * sign up or log in first and are then sent to that booking).
 * Dealership, insurance, and roadside tiles keep their own existing flows.
 */
type Tile = {
  label: string;
  href: string;
  icon: keyof typeof ICONS;
  /** Shown under the label. */
  note?: string;
  /** Which logged-in role should skip signup and go straight to its own page. */
  loggedIn?: { role: string; href: string };
};

const book = (service: string) => "/customer/book?service=" + service;

const TILES: Tile[] = [
  {
    label: "Dealership Request",
    href: "/#for-dealerships",
    icon: "dealership",
    note: "One-time service or full-time hire",
  },
  {
    label: "Insurance Claim Services",
    href: "/signup?role=insurer",
    loggedIn: { role: "insurer", href: "/insurer/request" },
    icon: "insurance",
    note: "Claim photo inspections",
  },
  { label: "Diagnostic", href: book("diagnostics"), icon: "diagnostic" },
  {
    label: "Roadside Service",
    href: "/roadside",
    icon: "roadside",
    note: "5 gallons of free gas",
  },
  { label: "Brakes", href: book("brakes"), icon: "brakes" },
  { label: "Batteries", href: book("battery"), icon: "battery" },
  { label: "Tires/Alignments", href: book("tire"), icon: "tire" },
  { label: "Engine Cooling", href: book("cooling"), icon: "cooling" },
  { label: "Oil Leaks", href: book("oil_leak"), icon: "oil" },
  { label: "Check-Engine Diagnostics (like sensors and ignition parts)", href: book("check_engine"), icon: "engine" },
  { label: "Suspension", href: book("suspension"), icon: "suspension" },
  { label: "Alternators/Starters", href: book("alternator_starter"), icon: "alternator" },
  { label: "Transmissions", href: book("transmission"), icon: "transmission" },
  { label: "Exhaust/Emissions Systems", href: book("exhaust"), icon: "exhaust" },
  { label: "Engine rebuild / replacement", href: book("engine_rebuild"), icon: "rebuild", note: "Quote in person" },
  { label: "Transmission rebuild / replacement", href: book("transmission_rebuild"), icon: "transmission", note: "Quote in person" },
  { label: "Key Programming", href: book("key_programming"), icon: "key", note: "Quote on request" },
  { label: "Towing", href: book("towing"), icon: "tow", note: "Quote on request" },
];

const ICONS = {
  dealership: (
    <>
      <path d="M3 10 5 4h14l2 6" />
      <path d="M4 10v10h16V10" />
      <path d="M9 20v-6h6v6" />
      <path d="M3 10c0 1.5 1.5 2.5 3 2.5S9 11.5 9 10c0 1.5 1.5 2.5 3 2.5s3-1 3-2.5c0 1.5 1.5 2.5 3 2.5s3-1 3-2.5" />
    </>
  ),
  insurance: (
    <>
      <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
  diagnostic: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M6 10h3l1.5-3 3 6 1.5-3h3" />
      <path d="M9 20h6M12 16v4" />
    </>
  ),
  roadside: (
    <>
      <path d="M5 17h14l-1.5-6h-11z" />
      <path d="M8 11 9.5 6h5L16 11" />
      <circle cx="7.5" cy="18.5" r="1.5" />
      <circle cx="16.5" cy="18.5" r="1.5" />
      <path d="M12 2v2M6 3l1 1.5M18 3l-1 1.5" />
    </>
  ),
  brakes: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="3" />
      <path d="M12 4v2M12 18v2M4 12h2M18 12h2" />
    </>
  ),
  battery: (
    <>
      <rect x="3" y="7" width="18" height="12" rx="2" />
      <path d="M7 7V5h3v2M14 7V5h3v2" />
      <path d="M6.5 13h3M8 11.5v3M14.5 13h3" />
    </>
  ),
  tire: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v5M12 16v5M3 12h5M16 12h5" />
    </>
  ),
  cooling: (
    <>
      <path d="M10 4a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z" />
      <path d="M12 8v8" />
      <path d="M17 5h4M17 8h3" />
    </>
  ),
  oil: (
    <>
      <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />
      <path d="M9 14a3 3 0 0 0 3 3" />
    </>
  ),
  engine: (
    <>
      <path d="M4 10h3V7h6v3h3l2 2h2v6h-3l-2 2H7l-3-3z" />
      <path d="M9 4h6" />
    </>
  ),
  suspension: (
    <>
      <path d="M12 3v2M8 5h8" />
      <path d="m8 7 8 2-8 2 8 2-8 2 8 2" />
      <path d="M8 19h8M12 19v2" />
    </>
  ),
  alternator: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="m13 6-3 6h4l-3 6" />
      <path d="M5 9 3 7M19 9l2-2" />
    </>
  ),
  transmission: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v6M12 15v6M3 12h6M15 12h6" />
      <path d="m5.6 5.6 4.3 4.3M14.1 14.1l4.3 4.3M18.4 5.6l-4.3 4.3M9.9 14.1l-4.3 4.3" />
    </>
  ),
  exhaust: (
    <>
      <path d="M3 14h9a3 3 0 0 0 3-3V9h6" />
      <path d="M3 17h10a6 6 0 0 0 6-6" />
      <path d="M18 3c-1 1.5 1 2 0 3.5M21 3c-1 1.5 1 2 0 3.5" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="14" r="4" />
      <path d="m11 11 9-9" />
      <path d="m16 6 3 3" />
      <path d="m14 8 2 2" />
    </>
  ),
  tow: (
    <>
      <path d="M2 16V9h9l3 4h6v3" />
      <path d="M11 9V5h4l3 4" />
      <circle cx="6" cy="17.5" r="1.8" />
      <circle cx="17" cy="17.5" r="1.8" />
    </>
  ),
  rebuild: (
    <>
      <path d="M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2-2z" />
      <path d="M4 4l3 3" />
    </>
  ),
} satisfies Record<string, ReactNode>;

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className="service-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

export function CommonServices() {
  const [role, setRole] = useState<string | null>(null);
  useEffect(() => {
    let stop = false;
    api<{ user: { role: string } | null }>("/api/me")
      .then((me) => {
        if (!stop) setRole(me.user?.role ?? null);
      })
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, []);

  return (
    <div className="service-grid" id="common-services">
      {TILES.map((tile) => {
        let href = tile.href;
        if (tile.loggedIn && role === tile.loggedIn.role) href = tile.loggedIn.href;
        return (
          <Fragment key={tile.label}>
          <Link className="service-tile" href={href} data-service={tile.label}>
            <Icon name={tile.icon} />
            <span className="service-label">
              {tile.label.split("/").map((part, index, parts) => (
                <span key={index}>
                  {part}
                  {index < parts.length - 1 ? "/" : ""}
                  {index < parts.length - 1 ? <wbr /> : null}
                </span>
              ))}
            </span>
            {tile.note ? <span className="service-note">{tile.note}</span> : null}
          </Link>
          </Fragment>
        );
      })}
      {/* Specialty boxes come after every tile so the Towing tile sits beside Key Programming in the grid. */}
      <KeyProgrammingBoxes />
      <TowingBoxes />
    </div>
  );
}

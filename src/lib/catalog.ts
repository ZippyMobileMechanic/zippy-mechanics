export type ServiceId =
  | "oil"
  | "brakes"
  | "battery"
  | "diagnostics"
  | "tire"
  | "check_engine"
  | "cooling"
  | "multipoint"
  | "oil_leak"
  | "suspension"
  | "alternator_starter"
  | "transmission"
  | "exhaust"
  | "engine_rebuild"
  | "transmission_rebuild"
  | "key_programming"
  | "towing"
  | "other";

export type Service = {
  id: ServiceId;
  label: string;
  blurb: string;
  laborHours: number;
  partsCents: number;
  /**
   * Labor-only starting price in cents, set just under the lowest competitor labor price.
   * Parts are never included: they are quoted separately after diagnosis, at cost plus markup.
   * Shown to customers as "Starts at $X*".
   * Services without it keep the hourly-rate estimate.
   */
  startingPriceCents?: number;
  /** No listed price: the mechanic quotes in person and the customer approves the final price. */
  quoteInPerson?: boolean;
};

export const SERVICES: Service[] = [
  { id: "oil", label: "Oil change", blurb: "Oil, filter, and a quick look underneath.", laborHours: 0.8, partsCents: 4800, startingPriceCents: 2600 },
  { id: "brakes", label: "Brakes", blurb: "Pads, rotors, and a brake check at your curb.", laborHours: 1.8, partsCents: 14500, startingPriceCents: 13900 },
  { id: "battery", label: "Battery", blurb: "Test, jump, or replace a dead battery.", laborHours: 0.6, partsCents: 16900, startingPriceCents: 3900 },
  { id: "diagnostics", label: "Diagnostics", blurb: "Scan, listen, and find what the car is telling you.", laborHours: 1, partsCents: 0, startingPriceCents: 4900 },
  { id: "tire", label: "Tire or flat", blurb: "Plug, swap, or get you rolling again.", laborHours: 0.7, partsCents: 3500, startingPriceCents: 1900 },
  { id: "check_engine", label: "Check engine", blurb: "Read the light and explain the next step.", laborHours: 1.1, partsCents: 0, startingPriceCents: 4900 },
  { id: "cooling", label: "Overheating", blurb: "Coolant, leaks, and cooling-system checks.", laborHours: 1.5, partsCents: 6200, startingPriceCents: 20900 },
  { id: "multipoint", label: "Routine service multi-point inspection", blurb: "A routine check of fluids, brakes, tires, battery, lights, and belts.", laborHours: 0.6, partsCents: 0, startingPriceCents: 3900 },
  // Added for the home page Common Services list. Priced exactly like "Something else":
  // the mechanic's hourly rate for 1 labor hour plus travel, no parts estimate (final price is quoted by the mechanic).
  { id: "oil_leak", label: "Oil leaks", blurb: "Find and fix an oil leak.", laborHours: 1, partsCents: 0, startingPriceCents: 13900 },
  { id: "suspension", label: "Suspension", blurb: "Shocks, struts, control arms, and other suspension work.", laborHours: 1, partsCents: 0, startingPriceCents: 13900 },
  { id: "alternator_starter", label: "Alternators/starters", blurb: "Charging or starting problems, alternator or starter replacement.", laborHours: 1, partsCents: 0, startingPriceCents: 13900 },
  { id: "transmission", label: "Transmissions", blurb: "Transmission diagnosis, fluid, or repair.", laborHours: 1, partsCents: 0, startingPriceCents: 9400 },
  { id: "exhaust", label: "Exhaust/emissions systems", blurb: "Exhaust leaks, mufflers, catalytic converters, and emissions problems.", laborHours: 1, partsCents: 0, startingPriceCents: 14700 },
  { id: "engine_rebuild", label: "Engine rebuild / replacement", blurb: "Engine rebuild, replacement, or major engine repair.", laborHours: 1, partsCents: 0, quoteInPerson: true },
  { id: "transmission_rebuild", label: "Transmission rebuild / replacement", blurb: "Transmission rebuild, replacement, or major transmission repair.", laborHours: 1, partsCents: 0, quoteInPerson: true },
  // Key Programming and Towing: quote on request.
  { id: "key_programming", label: "Key Programming", blurb: "Car key and key fob programming, lost keys, spare keys, transponder and push-to-start keys. Quote on request.", laborHours: 1, partsCents: 0 },
  { id: "towing", label: "Towing", blurb: "Tow or transport a vehicle with a tow truck or trailer. Quote on request.", laborHours: 1, partsCents: 0 },
  { id: "other", label: "Something else", blurb: "Describe it and a nearby mechanic will quote it.", laborHours: 1, partsCents: 0, startingPriceCents: 9000 },
];

export const SERVICE_BY_ID = Object.fromEntries(SERVICES.map((service) => [service.id, service])) as Record<
  ServiceId,
  Service
>;

export type Town = { name: string; lat: number; lng: number };

export const TOWNS: Town[] = [
  { name: "Alton", lat: 38.8906, lng: -90.1843 },
  { name: "Antioch", lat: 42.4772, lng: -88.0956 },
  { name: "Arlington Heights", lat: 42.0884, lng: -87.9806 },
  { name: "Aurora", lat: 41.7606, lng: -88.3201 },
  { name: "Belleville", lat: 38.5201, lng: -89.984 },
  { name: "Belvidere", lat: 42.2639, lng: -88.8443 },
  { name: "Bloomington", lat: 40.4842, lng: -88.9937 },
  { name: "Bolingbrook", lat: 41.6986, lng: -88.0684 },
  { name: "Buffalo Grove", lat: 42.1514, lng: -87.9598 },
  { name: "Cairo", lat: 37.0053, lng: -89.1765 },
  { name: "Carbondale", lat: 37.7273, lng: -89.2168 },
  { name: "Centralia", lat: 38.525, lng: -89.1334 },
  { name: "Champaign", lat: 40.1164, lng: -88.2434 },
  { name: "Charleston", lat: 39.4961, lng: -88.1761 },
  { name: "Chicago", lat: 41.8781, lng: -87.6298 },
  { name: "Cicero", lat: 41.8456, lng: -87.7539 },
  { name: "Collinsville", lat: 38.6703, lng: -89.9845 },
  { name: "Danville", lat: 40.1245, lng: -87.63 },
  { name: "Decatur", lat: 39.8403, lng: -88.9548 },
  { name: "Deerfield", lat: 42.1711, lng: -87.8445 },
  { name: "DeKalb", lat: 41.9295, lng: -88.7504 },
  { name: "Des Plaines", lat: 42.0334, lng: -87.8834 },
  { name: "Dixon", lat: 41.8389, lng: -89.4796 },
  { name: "East St. Louis", lat: 38.6245, lng: -90.1509 },
  { name: "Edwardsville", lat: 38.8114, lng: -89.9532 },
  { name: "Effingham", lat: 39.12, lng: -88.5434 },
  { name: "Elgin", lat: 42.0354, lng: -88.2826 },
  { name: "Evanston", lat: 42.0451, lng: -87.6877 },
  { name: "Freeport", lat: 42.2967, lng: -89.6212 },
  { name: "Galesburg", lat: 40.9478, lng: -90.3712 },
  { name: "Grayslake", lat: 42.3445, lng: -88.0417 },
  { name: "Gurnee", lat: 42.3703, lng: -87.902 },
  { name: "Harrisburg", lat: 37.7384, lng: -88.5406 },
  { name: "Highland Park", lat: 42.1817, lng: -87.8003 },
  { name: "Jacksonville", lat: 39.7339, lng: -90.229 },
  { name: "Joliet", lat: 41.525, lng: -88.0817 },
  { name: "Kankakee", lat: 41.12, lng: -87.8612 },
  { name: "Lake Forest", lat: 42.2586, lng: -87.8406 },
  { name: "Lake Zurich", lat: 42.1969, lng: -88.0934 },
  { name: "Libertyville", lat: 42.2831, lng: -87.9531 },
  { name: "Lincoln", lat: 40.1484, lng: -89.3648 },
  { name: "Macomb", lat: 40.4592, lng: -90.6718 },
  { name: "Marion", lat: 37.7306, lng: -88.9331 },
  { name: "Mattoon", lat: 39.4831, lng: -88.3728 },
  { name: "Moline", lat: 41.5067, lng: -90.5151 },
  { name: "Mount Prospect", lat: 42.0664, lng: -87.9373 },
  { name: "Mount Vernon", lat: 38.3173, lng: -88.9031 },
  { name: "Mundelein", lat: 42.2631, lng: -88.004 },
  { name: "Naperville", lat: 41.7508, lng: -88.1535 },
  { name: "Normal", lat: 40.5142, lng: -88.9906 },
  { name: "North Chicago", lat: 42.3256, lng: -87.8412 },
  { name: "Oak Lawn", lat: 41.7109, lng: -87.7581 },
  { name: "Oak Park", lat: 41.885, lng: -87.7845 },
  { name: "Olney", lat: 38.7309, lng: -88.0853 },
  { name: "Orland Park", lat: 41.6303, lng: -87.8539 },
  { name: "Ottawa", lat: 41.3456, lng: -88.8426 },
  { name: "Palatine", lat: 42.1103, lng: -88.0342 },
  { name: "Pekin", lat: 40.5675, lng: -89.6407 },
  { name: "Peoria", lat: 40.6936, lng: -89.589 },
  { name: "Pontiac", lat: 40.8809, lng: -88.6298 },
  { name: "Quincy", lat: 39.9356, lng: -91.4099 },
  { name: "Rock Island", lat: 41.5095, lng: -90.5787 },
  { name: "Rockford", lat: 42.2711, lng: -89.094 },
  { name: "Round Lake", lat: 42.3534, lng: -88.0934 },
  { name: "Salem", lat: 38.627, lng: -88.9456 },
  { name: "Schaumburg", lat: 42.0334, lng: -88.0834 },
  { name: "Skokie", lat: 42.0324, lng: -87.7416 },
  { name: "Springfield", lat: 39.7817, lng: -89.6501 },
  { name: "Sterling", lat: 41.7886, lng: -89.6962 },
  { name: "Tinley Park", lat: 41.5731, lng: -87.7845 },
  { name: "Urbana", lat: 40.1106, lng: -88.2073 },
  { name: "Vernon Hills", lat: 42.2195, lng: -87.9795 },
  { name: "Waukegan", lat: 42.3636, lng: -87.8448 },
  { name: "Wheaton", lat: 41.8661, lng: -88.107 },
  { name: "Zion", lat: 42.4461, lng: -87.8329 },
];

export function findTown(name: string): Town | undefined {
  const wanted = name.trim().toLowerCase();
  return TOWNS.find((town) => town.name.toLowerCase() === wanted);
}

export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export type Availability = Partial<Record<(typeof WEEKDAYS)[number], [string, string]>>;

export const DEFAULT_AVAILABILITY: Availability = {
  mon: ["08:00", "18:00"],
  tue: ["08:00", "18:00"],
  wed: ["08:00", "18:00"],
  thu: ["08:00", "18:00"],
  fri: ["08:00", "18:00"],
  sat: ["09:00", "15:00"],
};

export const STATUS_LABEL: Record<string, string> = {
  requested: "Requested",
  accepted: "Accepted",
  en_route: "En route",
  in_progress: "In progress",
  completed: "Completed",
  declined: "Declined",
  cancelled: "Cancelled",
};

export const TRACK_STEPS = ["requested", "accepted", "en_route", "in_progress", "completed"] as const;

/**
 * Services that no mechanic lists as a skill yet (added with the home page Common Services list).
 * Any nearby approved mechanic can take them, the same way "Something else" works.
 */
export const OPEN_SERVICES: readonly string[] = [
  "oil_leak",
  "suspension",
  "alternator_starter",
  "transmission",
  "exhaust",
  "engine_rebuild",
  "transmission_rebuild",
];

export const SPECIALTY_SERVICES: readonly string[] = ["key_programming", "towing"];

export function mechanicOffersService(skills: readonly string[], wanted: string): boolean {
  if (SPECIALTY_SERVICES.includes(wanted)) return skills.includes(wanted);
  if (skills.length > 0 && skills.every((skill) => SPECIALTY_SERVICES.includes(skill))) return false;
  return wanted === "other" || OPEN_SERVICES.includes(wanted) || skills.includes(wanted) || skills.includes("other");
}

export function isServiceId(value: string): value is ServiceId {
  return Object.prototype.hasOwnProperty.call(SERVICE_BY_ID, value);
}

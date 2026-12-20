export type ServiceId =
  | "oil"
  | "brakes"
  | "battery"
  | "diagnostics"
  | "tire"
  | "check_engine"
  | "cooling"
  | "other";

export type Service = {
  id: ServiceId;
  label: string;
  blurb: string;
  laborHours: number;
  partsCents: number;
};

export const SERVICES: Service[] = [
  { id: "oil", label: "Oil change", blurb: "Oil, filter, and a quick look underneath.", laborHours: 0.8, partsCents: 4800 },
  { id: "brakes", label: "Brakes", blurb: "Pads, rotors, and a brake check at your curb.", laborHours: 1.8, partsCents: 14500 },
  { id: "battery", label: "Battery", blurb: "Test, jump, or replace a dead battery.", laborHours: 0.6, partsCents: 16900 },
  { id: "diagnostics", label: "Diagnostics", blurb: "Scan, listen, and find what the car is telling you.", laborHours: 1, partsCents: 0 },
  { id: "tire", label: "Tire or flat", blurb: "Plug, swap, or get you rolling again.", laborHours: 0.7, partsCents: 3500 },
  { id: "check_engine", label: "Check engine", blurb: "Read the light and explain the next step.", laborHours: 1.1, partsCents: 0 },
  { id: "cooling", label: "Overheating", blurb: "Coolant, leaks, and cooling-system checks.", laborHours: 1.5, partsCents: 6200 },
  { id: "other", label: "Something else", blurb: "Describe it and a nearby mechanic will quote it.", laborHours: 1, partsCents: 0 },
];

export const SERVICE_BY_ID = Object.fromEntries(SERVICES.map((service) => [service.id, service])) as Record<
  ServiceId,
  Service
>;

export const TOWNS = [
  { name: "Libertyville", lat: 42.2831, lng: -87.9531 },
  { name: "Waukegan", lat: 42.3636, lng: -87.8448 },
  { name: "Gurnee", lat: 42.3703, lng: -87.902 },
  { name: "Mundelein", lat: 42.2631, lng: -88.004 },
  { name: "Vernon Hills", lat: 42.2195, lng: -87.9795 },
  { name: "Highland Park", lat: 42.1817, lng: -87.8003 },
  { name: "Lake Forest", lat: 42.2586, lng: -87.8406 },
  { name: "Grayslake", lat: 42.3445, lng: -88.0417 },
  { name: "Round Lake", lat: 42.3534, lng: -88.0934 },
  { name: "Antioch", lat: 42.4772, lng: -88.0956 },
  { name: "Zion", lat: 42.4461, lng: -87.8329 },
  { name: "Buffalo Grove", lat: 42.1514, lng: -87.9598 },
  { name: "Deerfield", lat: 42.1711, lng: -87.8445 },
  { name: "Lake Zurich", lat: 42.1969, lng: -88.0934 },
  { name: "North Chicago", lat: 42.3256, lng: -87.8412 },
] as const;

export const PLATFORM_FEE_RATE = 0.15;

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

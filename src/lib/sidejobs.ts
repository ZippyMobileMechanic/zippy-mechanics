import type { Availability } from "./catalog";

export type SideJobWindows = {
  evenings: boolean;
  weekends: boolean;
  daysOff: string[];
  dayOffStart: string;
  dayOffEnd: string;
};

export const EVENING_WINDOW: [string, string] = ["17:00", "21:00"];
export const WEEKEND_WINDOW: [string, string] = ["08:00", "18:00"];
const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

/** Turn side-job windows into the weekly availability the booking slots use. */
export function windowsToAvailability(windows: SideJobWindows): Availability {
  const availability: Availability = {};
  if (windows.evenings) {
    for (const day of ["mon", "tue", "wed", "thu", "fri"] as const) availability[day] = [...EVENING_WINDOW];
  }
  for (const day of windows.daysOff) {
    if ((DAY_KEYS as readonly string[]).includes(day)) {
      availability[day as (typeof DAY_KEYS)[number]] = [windows.dayOffStart, windows.dayOffEnd];
    }
  }
  if (windows.weekends) {
    availability.sat = [...WEEKEND_WINDOW];
    availability.sun = [...WEEKEND_WINDOW];
  }
  return availability;
}

export function describeWindows(windows: Partial<SideJobWindows> | null | undefined): string {
  if (!windows) return "";
  const parts: string[] = [];
  if (windows.evenings) parts.push("Weekday evenings 5–9 PM");
  if (windows.weekends) parts.push("Weekends 8 AM–6 PM");
  if (windows.daysOff?.length) {
    parts.push("Days off (" + windows.daysOff.join(", ") + ") " + (windows.dayOffStart ?? "") + "–" + (windows.dayOffEnd ?? ""));
  }
  return parts.join(" · ");
}

/** Whether a moment falls inside a mechanic's weekly availability, in Illinois (Central) time. */
export function withinAvailability(availability: Availability | null | undefined, when: Date): boolean {
  if (!availability || Object.keys(availability).length === 0) return true;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(when);
  const weekday = (parts.find((part) => part.type === "weekday")?.value ?? "").toLowerCase().slice(0, 3) as (typeof DAY_KEYS)[number];
  const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
  const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
  const window = availability[weekday];
  if (!window) return false;
  const clock = hour + ":" + minute;
  return clock >= window[0] && clock < window[1];
}

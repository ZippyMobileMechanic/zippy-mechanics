/**
 * Mechanic bonus program copy and US federal holiday dates.
 * Pure functions with no database access, so client pages can import them.
 */
export const SIGN_ON_BONUS_CENTS = 100_000;
export const HOLIDAY_BONUS_CENTS = 10_000;
export const SIGN_ON_JOBS_REQUIRED = 100;
export const HOLIDAY_LIFETIME_JOBS_REQUIRED = 100;
export const HOLIDAY_RECENT_JOBS_REQUIRED = 5;
export const HOLIDAY_ACTIVITY_DAYS = 30;

export const BONUS_SIGN_ON_COPY = "$1,000 sign-on bonus after 100 completed work orders";
export const BONUS_HOLIDAY_COPY =
  "Earn $100 on each of 11 federal holidays, no work required, once you've completed 100 jobs and stay active with 5+ repair jobs a month";
export const BONUS_TERMS_COPY =
  "Bonuses are paid as 1099 contractor payments. Zippy may change or end the bonus program.";

export type FederalHoliday = { date: string; name: string };

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Day of week for a calendar date (0 = Sunday), independent of the server time zone. */
function weekday(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

/** Day of month of the n-th given weekday (0 = Sunday) in a month. */
function nthWeekday(year: number, month: number, dow: number, n: number): number {
  const first = weekday(year, month, 1);
  return 1 + ((dow - first + 7) % 7) + (n - 1) * 7;
}

/** Day of month of the last given weekday (0 = Sunday) in a month. */
function lastWeekday(year: number, month: number, dow: number): number {
  const last = new Date(Date.UTC(year, month, 0, 12)).getUTCDate();
  return last - ((weekday(year, month, last) - dow + 7) % 7);
}

/** The 11 US federal holidays for a year, on their actual dates (no weekend "observed" shift). */
export function federalHolidays(year: number): FederalHoliday[] {
  return [
    { date: iso(year, 1, 1), name: "New Year's Day" },
    { date: iso(year, 1, nthWeekday(year, 1, 1, 3)), name: "MLK Jr. Day" },
    { date: iso(year, 2, nthWeekday(year, 2, 1, 3)), name: "Presidents' Day" },
    { date: iso(year, 5, lastWeekday(year, 5, 1)), name: "Memorial Day" },
    { date: iso(year, 6, 19), name: "Juneteenth" },
    { date: iso(year, 7, 4), name: "Independence Day" },
    { date: iso(year, 9, nthWeekday(year, 9, 1, 1)), name: "Labor Day" },
    { date: iso(year, 10, nthWeekday(year, 10, 1, 2)), name: "Columbus Day" },
    { date: iso(year, 11, 11), name: "Veterans Day" },
    { date: iso(year, 11, nthWeekday(year, 11, 4, 4)), name: "Thanksgiving" },
    { date: iso(year, 12, 25), name: "Christmas" },
  ];
}

/** Today's date in Illinois (America/Chicago) as YYYY-MM-DD. */
export function chicagoToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Next federal holiday on or after the given date. */
export function nextFederalHoliday(today: string): FederalHoliday {
  const year = Number(today.slice(0, 4));
  const all = [...federalHolidays(year), ...federalHolidays(year + 1)];
  return all.find((h) => h.date >= today) ?? all[all.length - 1];
}

/** "Fri, Dec 25, 2026" for a YYYY-MM-DD date. */
export function formatHolidayDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
  });
}

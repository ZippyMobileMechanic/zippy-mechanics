/**
 * Dealership "Hire a Full-Time Mechanic" pricing (owner rule, 2026-12-21).
 * Dealerships pay a $1,000/month Zippy service fee plus at least $50/hour for each technician,
 * with a minimum of 2 technicians. The $1,000/month fee is the owner's platform fee;
 * technician wages are not cut by any percentage.
 */
export const HIRE_SERVICE_FEE_CENTS = 100_000;
export const HIRE_MIN_TECHNICIANS = 2;
export const HIRE_MAX_TECHNICIANS = 100;
export const HIRE_MIN_HOURLY_WAGE = 50;
export const HIRE_DEFAULT_HOURS_PER_WEEK = 40;
export const HIRE_MAX_HOURS_PER_WEEK = 168;
export const HIRE_WEEKS_PER_MONTH = 4.33;

export function hireEstimate(technicians: number, hourlyWage: number, hoursPerWeek: number) {
  const weeklyWageCents = Math.round(technicians * hourlyWage * hoursPerWeek * 100);
  const monthlyWageCents = Math.round(weeklyWageCents * HIRE_WEEKS_PER_MONTH);
  return {
    serviceFeeCents: HIRE_SERVICE_FEE_CENTS,
    weeklyWageCents,
    monthlyWageCents,
    monthlyTotalCents: HIRE_SERVICE_FEE_CENTS + monthlyWageCents,
  };
}

export function hireDollars(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: cents % 100 === 0 ? 0 : 2 });
}

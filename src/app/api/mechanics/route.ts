import { currentUser } from "@/lib/auth";
import { OPEN_SERVICES, SERVICE_BY_ID, type ServiceId } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { milesBetween } from "@/lib/geo";
import { coverLabor, quoteJob } from "@/lib/pricing";
import { activeSubscription } from "@/lib/subscription";
import { PLAN_LABOR_ALLOWANCE_CENTS, planLaborRemainingCents, planLaborUsedCents } from "@/lib/plan-allowance";

type Profile = {
  user_id: string;
  display_name: string;
  bio: string;
  city: string;
  lat: number;
  lng: number;
  service_radius_miles: number;
  hourly_rate_cents: number;
  skills: string[];
  certifications: string[];
  rating_avg: string | number;
  rating_count: number;
  jobs_completed: number;
  vehicle: string;
  payout_percent: number;
};

export async function GET(request: Request) {
  const url = new URL(request.url);
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  const service = url.searchParams.get("service") ?? "other";
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return Response.json({ error: "Choose a location." }, { status: 400 });
  }
  const wanted = (SERVICE_BY_ID[service as ServiceId] ? service : "other") as string;
  const user = await currentUser();
  const subscription = user?.role === "customer" ? await activeSubscription(user.id) : null;
  const laborCovered = Boolean(subscription);
  const planRemainingCents = subscription && user ? await planLaborRemainingCents(user.id, subscription) : 0;
  const planUsedCents = subscription && user ? await planLaborUsedCents(user.id, subscription) : 0;
  const rows = await sql<Profile>(
    `select user_id, display_name, bio, city, lat, lng, service_radius_miles, hourly_rate_cents,
            skills, certifications, rating_avg, rating_count, jobs_completed, vehicle, payout_percent
     from mechanic_profiles
     where status = 'approved'`,
  );

  const mechanics = rows
    .map((row) => {
      const skills = Array.isArray(row.skills) ? row.skills : [];
      const miles = milesBetween(lat, lng, Number(row.lat), Number(row.lng));
      const baseQuote = quoteJob({
        serviceType: wanted,
        hourlyRateCents: row.hourly_rate_cents,
        customerLat: lat,
        customerLng: lng,
        mechanicLat: Number(row.lat),
        mechanicLng: Number(row.lng),
        payoutPercent: Number(row.payout_percent ?? 75),
      });
      const quote = laborCovered ? coverLabor(baseQuote, planRemainingCents) : baseQuote;
      return {
        id: row.user_id,
        name: row.display_name,
        bio: row.bio,
        city: row.city,
        lat: Number(row.lat),
        lng: Number(row.lng),
        radius: row.service_radius_miles,
        rateCents: row.hourly_rate_cents,
        skills,
        certifications: Array.isArray(row.certifications) ? row.certifications : [],
        rating: Number(row.rating_avg),
        ratingCount: row.rating_count,
        jobsCompleted: row.jobs_completed,
        vehicle: row.vehicle,
        miles,
        quote,
      };
    })
    .filter((mechanic) => mechanic.miles <= mechanic.radius)
    .filter((mechanic) => wanted === "other" || OPEN_SERVICES.includes(wanted) || mechanic.skills.includes(wanted) || mechanic.skills.includes("other"))
    .sort((a, b) => a.miles - b.miles);

  return Response.json({
    mechanics,
    plan: laborCovered
      ? { active: true, allowanceCents: PLAN_LABOR_ALLOWANCE_CENTS, usedCents: planUsedCents, remainingCents: planRemainingCents }
      : { active: false },
  });
}

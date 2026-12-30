import { mechanicOffersService, SERVICE_BY_ID, type ServiceId } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { milesBetween } from "@/lib/geo";
import { quoteJob } from "@/lib/pricing";
import { openSlots, unassignedQuote } from "@/lib/unassigned";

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
  const rows = await sql<Profile>(
    `select user_id, display_name, bio, city, lat, lng, service_radius_miles, hourly_rate_cents,
            skills, certifications, rating_avg, rating_count, jobs_completed, vehicle, payout_percent
     from mechanic_profiles
     where status = 'approved' and not exists (select 1 from users owner_u where owner_u.id = mechanic_profiles.user_id and owner_u.role in ('admin', 'staff'))`,
  );

  const mechanics = rows
    .map((row) => {
      const skills = Array.isArray(row.skills) ? row.skills : [];
      const miles = milesBetween(lat, lng, Number(row.lat), Number(row.lng));
      // Customers pay per repair: the estimate is always the full labor + travel + parts.
      const quote = quoteJob({
        serviceType: wanted,
        hourlyRateCents: row.hourly_rate_cents,
        customerLat: lat,
        customerLng: lng,
        mechanicLat: Number(row.lat),
        mechanicLng: Number(row.lng),
        payoutPercent: Number(row.payout_percent ?? 75),
      });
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
    .filter((mechanic) => mechanicOffersService(mechanic.skills, wanted))
    .sort((a, b) => a.miles - b.miles);

  // When nobody covers this spot, the page still lets the customer request; Zippy assigns a mechanic.
  return Response.json({ mechanics, unassignedQuote: unassignedQuote(wanted, lat, lng), openSlots: openSlots() });
}

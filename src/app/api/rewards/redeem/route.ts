import { isResponse, requireUser } from "@/lib/auth";
import type { Availability } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { milesBetween } from "@/lib/geo";
import { REWARDS, RedeemError, redeemReward, type RewardKind } from "@/lib/loyalty";
import { quoteJob } from "@/lib/pricing";
import { notifyUser } from "@/lib/push";
import { withinAvailability } from "@/lib/sidejobs";
import { unassignedQuote } from "@/lib/unassigned";
import { notifyMechanicAssigned, notifyRequestSubmitted } from "@/lib/notify-email";

/** Redeem points for a free reward visit. Customers only; balance and role are checked on the server. */
export async function POST(request: Request) {
  const user = await requireUser(["customer"]);
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "Missing booking details." }, { status: 400 });

  const rewardKind = String(body.reward ?? "");
  if (rewardKind !== "oil_change" && rewardKind !== "multipoint") {
    return Response.json({ error: "Pick a reward." }, { status: 400 });
  }
  const reward = REWARDS[rewardKind as RewardKind];
  const mechanicId = String(body.mechanicId ?? "");
  const problem = String(body.problem ?? "").trim().slice(0, 500);
  const vehicleYear = Number(body.vehicleYear);
  const vehicleMake = String(body.vehicleMake ?? "").trim();
  const vehicleModel = String(body.vehicleModel ?? "").trim();
  const locationLabel = String(body.locationLabel ?? "").trim();
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const scheduledAt = String(body.scheduledAt ?? "");

  if (!Number.isInteger(vehicleYear) || vehicleYear < 1980 || vehicleYear > 2027) {
    return Response.json({ error: "Enter the vehicle year." }, { status: 400 });
  }
  if (vehicleMake.length < 2 || vehicleModel.length < 1) {
    return Response.json({ error: "Enter the make and model." }, { status: 400 });
  }
  if (!locationLabel || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return Response.json({ error: "Choose where the car is." }, { status: 400 });
  }
  const when = new Date(scheduledAt);
  if (Number.isNaN(when.getTime()) || when.getTime() < Date.now()) {
    return Response.json({ error: "Pick a time that is still ahead." }, { status: 400 });
  }

  const profiles = await sql<{
    lat: number;
    lng: number;
    service_radius_miles: number;
    hourly_rate_cents: number;
    payout_percent: number;
    status: string;
    is_dealership_tech: boolean;
    availability: Availability;
  }>(
    `select lat, lng, service_radius_miles, hourly_rate_cents, status, is_dealership_tech, availability, payout_percent
     from mechanic_profiles where user_id = $1 and not exists (select 1 from users owner_u where owner_u.id = mechanic_profiles.user_id and owner_u.role in ('admin', 'staff'))`,
    [/^[0-9a-f-]{36}$/i.test(mechanicId) ? mechanicId : "00000000-0000-0000-0000-000000000000"],
  );
  const mechanic = profiles[0];
  // No mechanic picked: nobody approved covers this spot. Zippy takes the reward visit and assigns a mechanic.
  const unassigned = !mechanicId;
  if (!unassigned && (!mechanic || mechanic.status !== "approved")) {
    return Response.json({ error: "That mechanic is not taking jobs." }, { status: 400 });
  }
  if (!unassigned && mechanic.is_dealership_tech && !withinAvailability(mechanic.availability, when)) {
    return Response.json({ error: "That dealership technician only takes side jobs during their side-job windows. Pick one of their open times." }, { status: 400 });
  }
  if (!unassigned && milesBetween(lat, lng, Number(mechanic.lat), Number(mechanic.lng)) > mechanic.service_radius_miles) {
    return Response.json({ error: "That mechanic is outside their service area for this location." }, { status: 400 });
  }

  // Normal price of the reward service with this mechanic. The customer pays $0; the mechanic's payout
  // is computed from this normal price and funded by Zippy.
  const quote = unassigned ? unassignedQuote(reward.serviceType, lat, lng) : quoteJob({
    serviceType: reward.serviceType,
    hourlyRateCents: mechanic.hourly_rate_cents,
    customerLat: lat,
    customerLng: lng,
    mechanicLat: Number(mechanic.lat),
    mechanicLng: Number(mechanic.lng),
    payoutPercent: Number(mechanic.payout_percent ?? 75),
  });

  try {
    const result = await redeemReward({
      userId: user.id,
      reward: rewardKind,
      booking: { mechanicId: unassigned ? null : mechanicId, vehicleYear, vehicleMake, vehicleModel, locationLabel, lat, lng, scheduledAt, problem },
      quote: {
        laborCents: quote.laborCents,
        travelCents: quote.travelCents,
        partsCents: quote.partsCents,
        totalCents: quote.totalCents,
        platformFeeCents: quote.platformFeeCents,
        mechanicPayoutCents: quote.mechanicPayoutCents,
        payoutPercent: 100 - quote.platformFeePercent,
      },
    });
    if (!unassigned) await notifyUser(mechanicId, "New Zippy job", `A Zippy Rewards ${reward.label.toLowerCase()} visit is waiting for you to accept.`, `/mechanic/jobs/${result.id}`);
    notifyRequestSubmitted([result.id]);
    if (!unassigned) notifyMechanicAssigned(result.id, mechanicId);
    return Response.json({ id: result.id, balance: result.balance });
  } catch (error) {
    if (error instanceof RedeemError) return Response.json({ error: error.message }, { status: error.status });
    throw error;
  }
}

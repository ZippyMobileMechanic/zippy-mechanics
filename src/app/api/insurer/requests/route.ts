import { isResponse, requireUser } from "@/lib/auth";
import { findTown } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { inspectionQuote } from "@/lib/inspection";
import { addEvent } from "@/lib/jobs";
import { nearestRoadsideMechanics } from "@/lib/roadside";
import { notifyRequestSubmitted } from "@/lib/notify-email";

export async function GET() {
  const user = await requireUser(["insurer"]);
  if (isResponse(user)) return user;
  const profile = await sql("select * from insurer_profiles where user_id = $1", [user.id]);
  return Response.json({ profile: profile[0] ?? null, quote: inspectionQuote() });
}

/** Submit a claim photo inspection request. It is offered to nearby approved mechanics; the first to accept takes it. */
export async function POST(request: Request) {
  const user = await requireUser(["insurer"]);
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "Missing request details." }, { status: 400 });
  const claim = String(body.claimNumber ?? "").trim().slice(0, 60);
  if (claim.length < 2) return Response.json({ error: "Enter the claim number." }, { status: 400 });
  const year = Number(body.vehicleYear);
  const make = String(body.vehicleMake ?? "").trim().slice(0, 40);
  const model = String(body.vehicleModel ?? "").trim().slice(0, 40);
  if (!Number.isInteger(year) || year < 1980 || year > 2027) return Response.json({ error: "Enter the vehicle year." }, { status: 400 });
  if (make.length < 1 || model.length < 1) return Response.json({ error: "Enter the make and model." }, { status: 400 });
  const vin = String(body.vin ?? "").trim().toUpperCase().slice(0, 17);
  if (vin && !/^[A-HJ-NPR-Z0-9]{11,17}$/.test(vin)) return Response.json({ error: "Enter a valid VIN, or leave it blank." }, { status: 400 });
  const townName = String(body.town ?? "").trim();
  const town = findTown(townName);
  const lat = town ? town.lat : Number(body.lat);
  const lng = town ? town.lng : Number(body.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return Response.json({ error: "Choose the Illinois town where the vehicle is." }, { status: 400 });
  const address = String(body.address ?? "").trim().slice(0, 160);
  const locationLabel = (address ? address + ", " : "") + (town ? town.name + ", IL" : "Illinois");
  const ownerContact = String(body.ownerContact ?? "").trim().slice(0, 160);
  if (ownerContact.length < 3) return Response.json({ error: "Enter the vehicle owner's contact name and phone." }, { status: 400 });
  const damage = String(body.damageNotes ?? "").trim().slice(0, 1000);
  if (damage.length < 5) return Response.json({ error: "Describe the damage." }, { status: 400 });
  const due = String(body.dueDate ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || Number.isNaN(new Date(due + "T12:00:00Z").getTime())) {
    return Response.json({ error: "Enter the due date." }, { status: 400 });
  }

  const nearby = await nearestRoadsideMechanics(lat, lng, "gas");
  const quote = inspectionQuote();
  const profiles = await sql<{ company_name: string }>("select company_name from insurer_profiles where user_id = $1", [user.id]);
  const company = profiles[0]?.company_name ?? user.name;

  const id = crypto.randomUUID();
  await sql(
    "insert into jobs (" +
      "id, customer_id, mechanic_id, status, service_type, problem, vehicle_year, vehicle_make, vehicle_model, " +
      "location_label, lat, lng, scheduled_at, quote_labor_cents, quote_travel_cents, quote_parts_cents, " +
      "quote_total_cents, platform_fee_cents, mechanic_payout_cents, payment_status, payment_provider, " +
      "requester_kind, is_inspection, claim_number, vin, owner_contact, damage_notes, due_date, insurer_company_name" +
      ") values ($1,$2,null,'requested','inspection',$3,$4,$5,$6,$7,$8,$9,$10,$11,0,0,$11,$12,$13,'unpaid','pending','insurer',true,$14,$15,$16,$17,$18,$19)",
    [
      id,
      user.id,
      "Claim photo inspection for claim " + claim + ". " + damage,
      year,
      make,
      model,
      locationLabel,
      lat,
      lng,
      new Date(due + "T17:00:00-06:00").toISOString(),
      quote.totalCents,
      quote.platformFeeCents,
      quote.mechanicPayoutCents,
      claim,
      vin,
      ownerContact,
      damage,
      due,
      company,
    ],
  );
  await addEvent(id, "requested", company + " requested a claim photo inspection for claim " + claim + ". Payment is needed before nearby mechanics are alerted.", user.id);
  notifyRequestSubmitted([id]);
  return Response.json({ id, quote, nearbyCount: nearby.length });
}

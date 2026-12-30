import { createSession, currentUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addEvent } from "@/lib/jobs";
import { hashPassword } from "@/lib/password";
import { nearestRoadsideMechanics, roadsideQuote, roadsideType } from "@/lib/roadside";
import { notifyRequestSubmitted } from "@/lib/notify-email";

/** Create an emergency roadside request. No account needed: a guest session is created when nobody is signed in. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "Missing request details." }, { status: 400 });
  const type = roadsideType(String(body.type ?? ""));
  if (!type) return Response.json({ error: "Pick a roadside service." }, { status: 400 });
  const lat = Number(body.lat);
  const lng = Number(body.lng);
  const locationLabel = String(body.locationLabel ?? "").trim().slice(0, 160);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !locationLabel) {
    return Response.json({ error: "Share your location or enter where you are." }, { status: 400 });
  }
  const phone = String(body.phone ?? "").trim().slice(0, 30);
  if (phone.replace(/\D/g, "").length < 7) return Response.json({ error: "Enter a phone number the mechanic can call." }, { status: 400 });
  const year = Number(body.vehicleYear);
  const make = String(body.vehicleMake ?? "").trim().slice(0, 40);
  const model = String(body.vehicleModel ?? "").trim().slice(0, 40);
  if (!Number.isInteger(year) || year < 1980 || year > 2027) return Response.json({ error: "Enter the vehicle year." }, { status: 400 });
  if (make.length < 1 || model.length < 1) return Response.json({ error: "Enter the make and model." }, { status: 400 });
  const notes = String(body.notes ?? "").trim().slice(0, 400);
  const name = String(body.name ?? "").trim().slice(0, 80);

  const nearby = await nearestRoadsideMechanics(lat, lng, type.id);
  // Nobody approved covers this spot: still take the request. It stays unassigned for Zippy to assign a mechanic.
  // Battery price falls back to the standard default, the same as the price shown on the roadside page.
  const batteryCents = type.battery ? nearby[0]?.battery_price_cents ?? 18900 : 0;
  const quote = roadsideQuote(batteryCents);

  let user: { id: string; role: string } | null = await currentUser();
  let guest = false;
  if (user && user.role !== "customer") {
    return Response.json({ error: "Emergency roadside requests are for customers. Log out and request as a guest, or use a driver account." }, { status: 400 });
  }
  if (!user) {
    const id = crypto.randomUUID();
    await sql(
      "insert into users (id, email, password_hash, name, role, phone, is_guest) values ($1, $2, $3, $4, 'customer', $5, true)",
      [id, "guest-" + id + "@guest.zippy.local", await hashPassword(crypto.randomUUID() + crypto.randomUUID()), name || "Roadside guest", phone],
    );
    await createSession(id);
    user = { id, email: "", name: name || "Roadside guest", role: "customer" } as { id: string; role: string };
    guest = true;
  }
  if (!user) return Response.json({ error: "Could not start the request." }, { status: 500 });

  const id = crypto.randomUUID();
  const problem = "Emergency roadside: " + type.label + "." + (notes ? " " + notes : "");
  await sql(
    "insert into jobs (" +
      "id, customer_id, mechanic_id, status, service_type, problem, vehicle_year, vehicle_make, vehicle_model, " +
      "location_label, lat, lng, scheduled_at, quote_labor_cents, quote_travel_cents, quote_parts_cents, " +
      "quote_total_cents, platform_fee_cents, mechanic_payout_cents, payment_status, payment_provider, " +
      "requester_kind, is_emergency, roadside_type, contact_phone, roadside_parts_cents" +
      ") values ($1,$2,null,'requested',$3,$4,$5,$6,$7,$8,$9,$10,now(),$11,0,$12,$13,$14,$15,'unpaid','pending','customer',true,$16,$17,$12)",
    [
      id,
      user.id,
      type.id === "spare_tire" ? "tire" : type.id === "gas" ? "other" : "battery",
      problem,
      year,
      make,
      model,
      locationLabel,
      lat,
      lng,
      quote.priceCents,
      batteryCents,
      quote.totalCents,
      quote.platformFeeCents,
      quote.mechanicPayoutCents,
      type.id,
      phone,
    ],
  );
  await addEvent(
    id,
    "requested",
    "Emergency roadside request (" + type.label + "). Payment is needed before nearby mechanics are alerted.",
    user.id,
  );
  if (nearby.length === 0) {
    await addEvent(id, "requested", "No approved mechanic covered this spot yet. Waiting for Zippy to assign a mechanic.", user.id);
  }
  notifyRequestSubmitted([id]);
  return Response.json({ id, guest, quote, nearbyCount: nearby.length });
}

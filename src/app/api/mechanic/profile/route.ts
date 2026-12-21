import { isResponse, requireUser } from "@/lib/auth";
import { DEFAULT_AVAILABILITY, findTown, type Availability } from "@/lib/catalog";
import { sql } from "@/lib/db";

export async function GET() {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const rows = await sql("select * from mechanic_profiles where user_id = $1", [user.id]);
  return Response.json({ profile: rows[0] ?? null });
}

export async function PUT(request: Request) {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "Missing profile." }, { status: 400 });

  const current = await sql<{ status: string }>("select status from mechanic_profiles where user_id = $1", [user.id]);
  if (!current[0]) return Response.json({ error: "Profile missing." }, { status: 404 });
  if (current[0].status === "approved") {
    // Approved mechanics can still update rate, radius, and availability.
  }

  const displayName = String(body.displayName ?? user.name).trim();
  const bio = String(body.bio ?? "").trim().slice(0, 600);
  const city = String(body.city ?? "").trim();
  const town = findTown(city);
  const lat = town?.lat ?? Number(body.lat);
  const lng = town?.lng ?? Number(body.lng);
  const radius = Number(body.radius);
  const rate = Number(body.rateCents);
  const batteryPrice = body.batteryPriceCents === undefined || body.batteryPriceCents === null || body.batteryPriceCents === "" ? null : Number(body.batteryPriceCents);
  const skills = Array.isArray(body.skills) ? body.skills.map(String) : [];
  const certifications = Array.isArray(body.certifications) ? body.certifications.map(String) : [];
  const tools = String(body.tools ?? "").trim().slice(0, 300);
  const vehicle = String(body.vehicle ?? "").trim().slice(0, 120);
  const availability = (body.availability ?? DEFAULT_AVAILABILITY) as Availability;
  const contractorAck = Boolean(body.contractorAck);
  const w9LegalName = String(body.w9LegalName ?? "").trim();
  const w9BusinessName = String(body.w9BusinessName ?? "").trim();
  const w9TaxClass = String(body.w9TaxClass ?? "").trim();
  const w9Address = String(body.w9Address ?? "").trim();
  const w9MockLast4 = String(body.w9MockLast4 ?? "").trim();

  if (displayName.length < 2) return Response.json({ error: "Enter the name customers will see." }, { status: 400 });
  if (!town && (!Number.isFinite(lat) || !Number.isFinite(lng))) {
    return Response.json({ error: "Choose your home base in Illinois." }, { status: 400 });
  }
  if (!Number.isInteger(radius) || radius < 5 || radius > 40) {
    return Response.json({ error: "Service radius must be between 5 and 40 miles." }, { status: 400 });
  }
  if (!Number.isInteger(rate) || rate < 4000 || rate > 25000) {
    return Response.json({ error: "Hourly rate must be between $40 and $250." }, { status: 400 });
  }
  if (batteryPrice !== null && (!Number.isInteger(batteryPrice) || batteryPrice < 0 || batteryPrice > 200000)) {
    return Response.json({ error: "Battery price must be between $0 and $2,000." }, { status: 400 });
  }
  if (skills.length === 0) return Response.json({ error: "Pick at least one service." }, { status: 400 });
  if (w9MockLast4 && !/^\d{4}$/.test(w9MockLast4)) {
    return Response.json({ error: "Use a 4-digit mock placeholder, not a real tax ID." }, { status: 400 });
  }
  if (/\d{9}/.test(w9MockLast4) || /\d{3}-\d{2}-\d{4}/.test(JSON.stringify(body))) {
    return Response.json({ error: "Do not enter a Social Security number. This step is mocked." }, { status: 400 });
  }

  if (batteryPrice !== null) {
    await sql("update mechanic_profiles set battery_price_cents = $2 where user_id = $1", [user.id, batteryPrice]);
  }

  const w9Status = w9LegalName && w9Address && w9MockLast4 ? "submitted_mock" : "not_started";

  await sql(
    `update mechanic_profiles set
       display_name = $2, bio = $3, city = $4, lat = $5, lng = $6, service_radius_miles = $7,
       hourly_rate_cents = $8, skills = $9::jsonb, certifications = $10::jsonb, tools = $11, vehicle = $12,
       availability = $13::jsonb, contractor_ack = $14, w9_legal_name = $15, w9_business_name = $16,
       w9_tax_class = $17, w9_address = $18, w9_mock_last4 = $19, w9_status = $20, updated_at = now()
     where user_id = $1`,
    [
      user.id,
      displayName,
      bio,
      town?.name ?? city,
      town?.lat ?? lat,
      town?.lng ?? lng,
      radius,
      rate,
      JSON.stringify(skills),
      JSON.stringify(certifications),
      tools,
      vehicle,
      JSON.stringify(availability),
      contractorAck,
      w9LegalName,
      w9BusinessName,
      w9TaxClass,
      w9Address,
      w9MockLast4,
      w9Status,
    ],
  );
  return Response.json({ ok: true });
}

import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { fleetProfile } from "@/lib/fleet";
import { findTown } from "@/lib/catalog";

export async function GET() {
  const user = await requireUser(["fleet"]);
  if (isResponse(user)) return user;
  return Response.json({ profile: await fleetProfile(user.id) });
}

export async function PATCH(request: Request) {
  const user = await requireUser(["fleet"]);
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { companyName?: string; fleetSize?: number; city?: string } | null;
  const company = String(body?.companyName ?? "").trim().slice(0, 80);
  const size = Number(body?.fleetSize);
  if (company.length < 2) return Response.json({ error: "Enter the company name." }, { status: 400 });
  if (!Number.isInteger(size) || size < 1 || size > 100000) return Response.json({ error: "Enter the fleet size." }, { status: 400 });
  const town = body?.city ? findTown(String(body.city)) : undefined;
  if (body?.city && !town) return Response.json({ error: "Choose an Illinois town." }, { status: 400 });
  if (town) {
    await sql(
      "update fleet_profiles set company_name = $2, fleet_size = $3, city = $4, lat = $5, lng = $6 where user_id = $1",
      [user.id, company, size, town.name, town.lat, town.lng],
    );
  } else {
    await sql("update fleet_profiles set company_name = $2, fleet_size = $3 where user_id = $1", [user.id, company, size]);
  }
  return Response.json({ profile: await fleetProfile(user.id) });
}

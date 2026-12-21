import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { fleetVehicles, validateVehicle } from "@/lib/fleet";

export async function GET() {
  const user = await requireUser(["fleet"]);
  if (isResponse(user)) return user;
  return Response.json({ vehicles: await fleetVehicles(user.id) });
}

export async function POST(request: Request) {
  const user = await requireUser(["fleet"]);
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = validateVehicle(body);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  const id = crypto.randomUUID();
  await sql(
    "insert into fleet_vehicles (id, owner_id, vehicle_year, vehicle_make, vehicle_model, unit_number, plate, mileage) values ($1,$2,$3,$4,$5,$6,$7,$8)",
    [id, user.id, parsed.year, parsed.make, parsed.model, parsed.unit, parsed.plate, parsed.mileage],
  );
  return Response.json({ id, vehicles: await fleetVehicles(user.id) });
}

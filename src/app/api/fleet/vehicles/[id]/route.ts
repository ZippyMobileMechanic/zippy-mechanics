import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { fleetVehicles, validateVehicle } from "@/lib/fleet";

async function owned(id: string, userId: string) {
  const rows = await sql<{ id: string }>("select id from fleet_vehicles where id = $1 and owner_id = $2", [id, userId]);
  return Boolean(rows[0]);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["fleet"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(await owned(id, user.id))) return Response.json({ error: "Vehicle not found." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = validateVehicle(body);
  if ("error" in parsed) return Response.json({ error: parsed.error }, { status: 400 });
  await sql(
    "update fleet_vehicles set vehicle_year = $2, vehicle_make = $3, vehicle_model = $4, unit_number = $5, plate = $6, mileage = $7, updated_at = now() where id = $1",
    [id, parsed.year, parsed.make, parsed.model, parsed.unit, parsed.plate, parsed.mileage],
  );
  return Response.json({ vehicles: await fleetVehicles(user.id) });
}

/** Remove a vehicle from the fleet. Past jobs keep their vehicle details. */
export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["fleet"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !(await owned(id, user.id))) return Response.json({ error: "Vehicle not found." }, { status: 404 });
  await sql("update fleet_vehicles set retired = true, updated_at = now() where id = $1", [id]);
  return Response.json({ vehicles: await fleetVehicles(user.id) });
}

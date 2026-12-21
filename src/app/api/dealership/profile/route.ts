import { isResponse, requireUser } from "@/lib/auth";
import { TOWNS } from "@/lib/catalog";
import { sql } from "@/lib/db";

export async function GET() {
  const user = await requireUser(["dealership"]);
  if (isResponse(user)) return user;
  const rows = await sql("select * from dealership_profiles where user_id = $1", [user.id]);
  return Response.json({ profile: rows[0] ?? null, towns: TOWNS });
}

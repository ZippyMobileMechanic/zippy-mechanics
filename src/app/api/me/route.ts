import { currentUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ user: null });
  let mechanicStatus: string | null = null;
  if (user.role === "mechanic") {
    const rows = await sql<{ status: string }>("select status from mechanic_profiles where user_id = $1", [user.id]);
    mechanicStatus = rows[0]?.status ?? "draft";
  }
  return Response.json({ user, mechanicStatus });
}

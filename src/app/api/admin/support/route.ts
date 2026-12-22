import { sql } from "@/lib/db";
import { isDeskResponse, requireDesk } from "@/lib/staff";

export const dynamic = "force-dynamic";

/** Support tickets for the owner, Admin and Account Manager. Open tickets first, newest first. */
export async function GET() {
  const access = await requireDesk("support");
  if (isDeskResponse(access)) return access;
  const tickets = await sql(
    "select id, name, email, phone, topic, message, status, created_at, closed_at from support_tickets " +
      "order by case status when 'open' then 0 else 1 end, created_at desc limit 500",
  );
  return Response.json({ tickets });
}

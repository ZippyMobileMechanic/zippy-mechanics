import { sql } from "@/lib/db";
import { isDeskResponse, requireDesk } from "@/lib/staff";

export const dynamic = "force-dynamic";

/** Advertising inquiries for the owner, Admin and Account Manager. New inquiries first, newest first. */
export async function GET() {
  const access = await requireDesk("support");
  if (isDeskResponse(access)) return access;
  const inquiries = await sql(
    "select id, company, contact_name, email, phone, message, status, created_at, closed_at from sponsor_inquiries " +
      "order by case status when 'new' then 0 else 1 end, created_at desc limit 500",
  );
  return Response.json({ inquiries });
}

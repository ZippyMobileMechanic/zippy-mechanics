import { sql } from "@/lib/db";
import { adPlanLabel } from "@/lib/ads";
import { isDeskResponse, requireDesk } from "@/lib/staff";

export const dynamic = "force-dynamic";

/** Ad orders for the owner desk, newest first, with a computed display state. */
export async function GET() {
  const access = await requireDesk("support");
  if (isDeskResponse(access)) return access;
  const rows = await sql<{
    id: string; order_number: string; plan: string; billing: string; amount_cents: number; company: string;
    contact_name: string; email: string; phone: string; status: string; website_url: string; logo_bytes: number;
    logo_updated_at: string | null; paid_at: string | null; expires_at: string | null; created_at: string; expired: boolean;
  }>(
    "select id, order_number, plan, billing, amount_cents, company, contact_name, email, phone, status, website_url, logo_bytes, " +
      "logo_updated_at, paid_at, expires_at, created_at, (status = 'paid' and expires_at <= now()) as expired " +
      "from ad_orders order by created_at desc limit 500",
  );
  return Response.json({
    orders: rows.map((r) => ({
      ...r,
      plan_label: adPlanLabel(r.plan),
      logo_version: r.logo_updated_at ? String(new Date(r.logo_updated_at).getTime()) : "",
      live: r.status === "paid" && !r.expired && r.logo_bytes > 0 && r.website_url !== "",
    })),
  });
}

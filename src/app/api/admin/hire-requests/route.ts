import { isDeskResponse, requireDesk } from "@/lib/staff";
import { sql } from "@/lib/db";

const STATUSES = ["new", "contacted", "matched", "closed"];

/** Owner view of every dealership full-time hire request. */
export async function GET() {
  const user = await requireDesk("leads");
  if (isDeskResponse(user)) return user;
  const requests = await sql(
    "select h.id, h.dealership_id, h.dealership_name, h.location, h.contact_name, h.contact_email, h.contact_phone, h.schedule, h.start_date::text as start_date, " +
      "h.mechanics_needed, h.skills, h.pay_range, h.hourly_wage::float8 as hourly_wage, h.hours_per_week::float8 as hours_per_week, h.service_fee_cents, h.notes, h.status, h.created_at, h.updated_at, u.email as account_email " +
      "from dealership_hire_requests h join users u on u.id = h.dealership_id " +
      "order by case h.status when 'new' then 0 when 'contacted' then 1 when 'matched' then 2 else 3 end, h.created_at desc",
  );
  return Response.json({ requests });
}

/** Change a hire request status: new, contacted, matched, or closed. */
export async function POST(request: Request) {
  const user = await requireDesk("leads");
  if (isDeskResponse(user)) return user;
  const body = ((await request.json().catch(() => null)) ?? {}) as { id?: string; status?: string };
  const id = String(body.id ?? "");
  const status = String(body.status ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Request not found." }, { status: 404 });
  if (!STATUSES.includes(status)) return Response.json({ error: "Choose New, Contacted, Matched, or Closed." }, { status: 400 });
  const rows = await sql<{ id: string }>(
    "update dealership_hire_requests set status = $2, updated_at = now() where id = $1 returning id",
    [id, status],
  );
  if (!rows[0]) return Response.json({ error: "Request not found." }, { status: 404 });
  return Response.json({ ok: true, status });
}

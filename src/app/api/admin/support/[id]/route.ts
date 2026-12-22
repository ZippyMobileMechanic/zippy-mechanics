import { sql } from "@/lib/db";
import { isDeskResponse, requireDesk } from "@/lib/staff";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Mark a support ticket closed or reopen it. Body: { status: "open" | "closed" } */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await requireDesk("support");
  if (isDeskResponse(access)) return access;
  const { id } = await params;
  if (!UUID.test(id)) return Response.json({ error: "Ticket not found." }, { status: 404 });
  const body = ((await request.json().catch(() => null)) ?? {}) as { status?: unknown };
  const status = String(body.status ?? "");
  if (status !== "open" && status !== "closed") return Response.json({ error: "Choose open or closed." }, { status: 400 });
  const rows = await sql<{ id: string }>(
    "update support_tickets set status = $2, updated_at = now(), closed_at = case when $2 = 'closed' then now() else null end where id = $1 returning id",
    [id, status],
  );
  if (!rows[0]) return Response.json({ error: "Ticket not found." }, { status: 404 });
  return Response.json({ ok: true, status });
}

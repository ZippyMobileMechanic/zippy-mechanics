import { sql } from "@/lib/db";
import { isDeskResponse, requireDesk } from "@/lib/staff";

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Mark an advertising inquiry closed or new again. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const access = await requireDesk("support");
  if (isDeskResponse(access)) return access;
  const { id } = await params;
  if (!UUID_RE.test(id)) return Response.json({ error: "Inquiry not found." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { status?: unknown } | null;
  const status = body?.status;
  if (status !== "new" && status !== "closed") return Response.json({ error: "Choose new or closed." }, { status: 400 });
  const rows = await sql<{ id: string }>(
    "update sponsor_inquiries set status = $2, closed_at = case when $2 = 'closed' then now() else null end where id = $1 returning id",
    [id, status],
  );
  if (rows.length === 0) return Response.json({ error: "Inquiry not found." }, { status: 404 });
  return Response.json({ ok: true });
}

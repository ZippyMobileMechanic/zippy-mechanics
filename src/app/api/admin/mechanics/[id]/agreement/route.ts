import { isDeskResponse, requireDesk } from "@/lib/staff";
import { sql } from "@/lib/db";
import { isOwnerMechanic } from "@/lib/owner-mechanic";
import { sendAgreementEmail, siteOrigin } from "@/lib/agreement";

export const dynamic = "force-dynamic";

/** "Resend agreement": email the contractor the agreement link again. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const desk = await requireDesk("mechanics");
  if (isDeskResponse(desk)) return desk;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Contractor not found." }, { status: 404 });
  const rows = await sql<{ status: string }>("select status from mechanic_profiles where user_id = $1", [id]);
  if (!rows[0]) return Response.json({ error: "Contractor not found." }, { status: 404 });
  if (await isOwnerMechanic(id)) return Response.json({ error: "The owner does not need a contractor agreement." }, { status: 400 });
  if (rows[0].status !== "approved") return Response.json({ error: "The agreement is sent after the contractor is approved." }, { status: 400 });
  const result = await sendAgreementEmail(id, siteOrigin(request), "resend");
  return Response.json({ ok: true, email: result });
}

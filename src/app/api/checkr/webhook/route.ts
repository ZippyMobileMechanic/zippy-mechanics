import { sql } from "@/lib/db";
import { mapCheckrStatus } from "@/lib/screening";

export async function POST(request: Request) {
  const secret = process.env.CHECKR_WEBHOOK_SECRET?.trim();
  if (secret) {
    const provided = request.headers.get("x-checkr-signature") || request.headers.get("authorization") || "";
    if (!provided.includes(secret)) return Response.json({ error: "Invalid Checkr signature." }, { status: 401 });
  } else if (process.env.CHECKR_API_KEY) {
    return Response.json({ error: "Checkr webhook secret is not set." }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as {
    type?: string;
    data?: { object?: { id?: string; status?: string; candidate_id?: string } };
  } | null;
  const object = body?.data?.object;
  const reference = object?.id || object?.candidate_id;
  if (!reference || !object?.status) return Response.json({ ok: true });

  await sql(
    `update mechanic_profiles
     set background_check_status = $2, updated_at = now()
     where background_reference = $1 or background_reference = $3`,
    [reference, mapCheckrStatus(object.status), object.candidate_id ?? reference],
  );
  return Response.json({ ok: true });
}

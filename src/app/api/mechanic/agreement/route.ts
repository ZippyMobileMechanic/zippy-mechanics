import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { clientIp } from "@/lib/support";
import { currentSignature, recordSignature } from "@/lib/agreement";
import { AGREEMENT_VERSION } from "@/lib/agreement-copy";

export const dynamic = "force-dynamic";

async function profileStatus(id: string): Promise<string> {
  const rows = await sql<{ status: string }>("select status from mechanic_profiles where user_id = $1", [id]);
  return rows[0]?.status ?? "";
}

/** Contractor's agreement status. */
export async function GET() {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const sig = await currentSignature(user.id);
  return Response.json({
    version: AGREEMENT_VERSION,
    profileStatus: await profileStatus(user.id),
    signed: Boolean(sig),
    signedName: sig?.signed_name ?? "",
    signedAt: sig?.signed_at ?? null,
    suggestedName: user.name ?? "",
  });
}

/** Sign the current agreement: typed full legal name plus agreement confirmation. */
export async function POST(request: Request) {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { name?: unknown; agree?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  if (body?.agree !== true) return Response.json({ error: "Check \"I agree\" to sign." }, { status: 400 });
  if (name.length < 3 || !name.includes(" ")) return Response.json({ error: "Type your full legal name (first and last name)." }, { status: 400 });
  if (name.length > 120) return Response.json({ error: "That name is too long." }, { status: 400 });
  if ((await profileStatus(user.id)) !== "approved") {
    return Response.json({ error: "You can sign the agreement after your application is approved." }, { status: 400 });
  }
  await recordSignature(user.id, name, clientIp(request.headers), request.headers.get("user-agent") ?? "");
  const sig = await currentSignature(user.id);
  return Response.json({ ok: true, signed: true, signedName: sig?.signed_name ?? name, signedAt: sig?.signed_at ?? null });
}

import { createSpecialtyRequest } from "@/lib/specialty";

export const dynamic = "force-dynamic";

/** Public Key Programming request form on the home page. No account needed. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "Missing request details." }, { status: 400 });
  if (typeof body.website === "string" && body.website.trim()) return Response.json({ ok: true });
  return createSpecialtyRequest("key_programming", body);
}

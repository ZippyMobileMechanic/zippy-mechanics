import { query, sql } from "@/lib/db";
import { isUuid } from "@/lib/ads";
import { isDeskResponse, requireDesk } from "@/lib/staff";

export const dynamic = "force-dynamic";

type Row = { logo_data: Buffer | Uint8Array | null; logo_mime: string };

/**
 * Serve an ad logo. Public only while the ad is live (paid, not taken down, not expired).
 * The owner desk can preview any uploaded logo with ?admin=1.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isUuid(id)) return new Response("Not found", { status: 404 });
  const admin = new URL(request.url).searchParams.get("admin") === "1";
  if (admin) {
    const access = await requireDesk("support");
    if (isDeskResponse(access)) return new Response("Not found", { status: 404 });
  }
  const rows = admin
    ? await query<Row>("select logo_data, logo_mime from ad_orders where id = $1", [id])
    : await sql<Row>(
        "select logo_data, logo_mime from ad_orders where id = $1 and status = 'paid' and expires_at > now() and website_url <> ''",
        [id],
      );
  const row = rows[0];
  if (!row || !row.logo_data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.logo_data), {
    headers: {
      "content-type": row.logo_mime || "application/octet-stream",
      "cache-control": admin ? "private, no-store" : "public, max-age=300",
      "x-content-type-options": "nosniff",
      // Uploaded SVGs can contain scripts; sandbox them if opened directly.
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
    },
  });
}

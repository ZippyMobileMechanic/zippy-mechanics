import { query } from "@/lib/db";
import { isUuid } from "@/lib/ads";

export const dynamic = "force-dynamic";

/** The buyer can see the logo they uploaded for their own order (order id is an unguessable UUID). */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!isUuid(id)) return new Response("Not found", { status: 404 });
  const rows = await query<{ logo_data: Buffer | Uint8Array | null; logo_mime: string }>(
    "select logo_data, logo_mime from ad_orders where id = $1",
    [id],
  );
  const row = rows[0];
  if (!row || !row.logo_data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.logo_data), {
    headers: {
      "content-type": row.logo_mime || "application/octet-stream",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
    },
  });
}

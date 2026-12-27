import { sql } from "@/lib/db";
import { detectLogoType, getAdOrder, MAX_LOGO_BYTES, normalizeWebsite, publicAdOrder } from "@/lib/ads";

export const dynamic = "force-dynamic";

/** Buyer uploads the company logo and website for an ad order (after checkout). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const order = await getAdOrder(id);
  if (!order) return Response.json({ error: "Order not found." }, { status: 404 });
  if (order.status === "taken_down") return Response.json({ error: "This ad was taken down. Please contact Zippy support." }, { status: 400 });

  const form = await request.formData().catch(() => null);
  if (!form) return Response.json({ error: "Choose a logo file and enter your website." }, { status: 400 });

  const website = normalizeWebsite(form.get("website"));
  if (!website) return Response.json({ error: "Enter a valid website starting with http:// or https://." }, { status: 400 });

  const file = form.get("logo");
  const hasFile = file instanceof Blob && file.size > 0;
  if (!hasFile && order.logo_bytes === 0) return Response.json({ error: "Choose your company logo (PNG, JPG, WEBP, or SVG)." }, { status: 400 });

  if (hasFile) {
    if (file.size > MAX_LOGO_BYTES) return Response.json({ error: "That logo is too large. Use a file of 2 MB or less." }, { status: 413 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = detectLogoType(bytes);
    if (!mime) return Response.json({ error: "Use a PNG, JPG, WEBP, or SVG logo." }, { status: 400 });
    await sql(
      "update ad_orders set logo_data = $2, logo_mime = $3, logo_bytes = $4, logo_updated_at = now(), website_url = $5, updated_at = now() where id = $1",
      [id, Buffer.from(bytes), mime, bytes.length, website],
    );
  } else {
    await sql("update ad_orders set website_url = $2, updated_at = now() where id = $1", [id, website]);
  }
  const after = await getAdOrder(id);
  return Response.json({ ok: true, order: after ? publicAdOrder(after) : null });
}

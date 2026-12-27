import { sql } from "@/lib/db";
import { isDeskResponse, requireDesk } from "@/lib/staff";
import { listMerchProducts, listMerchVariants, storeReadiness } from "@/lib/merch";

export const dynamic = "force-dynamic";

export async function GET() {
  const desk = await requireDesk("finance");
  if (isDeskResponse(desk)) return desk;
  const [products, variants, ready, orders, items, notify] = await Promise.all([
    listMerchProducts(),
    listMerchVariants(),
    storeReadiness(),
    sql<Record<string, unknown>>(
      `select id, status, stripe_checkout_session_id, amount_cents, shipping_cents, customer_email, customer_name, customer_phone,
              ship_line1, ship_line2, ship_city, ship_state, ship_postal, ship_country,
              printful_order_id, printful_status, error, attempts, created_at, paid_at, sent_at,
              self_fulfillment, self_shipped_at, order_number, payment_method
       from merch_orders where status not in ('pending_payment', 'expired') or created_at > now() - interval '1 day'
       order by created_at desc limit 200`,
    ),
    sql<{ order_id: string; product_name: string; size: string; quantity: number; unit_price_cents: number }>(
      "select order_id, product_name, size, quantity, unit_price_cents, fulfillment from merch_order_items",
    ),
    sql<{ email: string; created_at: string }>("select email, created_at from merch_notify order by created_at desc limit 500"),
  ]);
  return Response.json({
    products,
    variants,
    readiness: ready,
    orders: orders.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id) })),
    notify,
  });
}

/** Owner edits prices and Printful sync variant IDs. */
export async function POST(request: Request) {
  const desk = await requireDesk("finance");
  if (isDeskResponse(desk)) return desk;
  const body = (await request.json().catch(() => ({}))) as {
    prices?: { id?: unknown; priceCents?: unknown }[];
    variants?: { productId?: unknown; size?: unknown; syncVariantId?: unknown }[];
  };
  for (const p of Array.isArray(body.prices) ? body.prices : []) {
    const id = typeof p.id === "string" ? p.id : "";
    const cents = Number(p.priceCents);
    if (!id || !Number.isInteger(cents) || cents < 50 || cents > 100000) {
      return Response.json({ error: "Prices must be between $0.50 and $1,000." }, { status: 400 });
    }
    await sql("update merch_products set price_cents = $2, updated_at = now() where id = $1 and not coming_soon", [id, cents]);
  }
  for (const v of Array.isArray(body.variants) ? body.variants : []) {
    const productId = typeof v.productId === "string" ? v.productId : "";
    const size = typeof v.size === "string" ? v.size : "";
    const syncId = typeof v.syncVariantId === "string" ? v.syncVariantId.trim() : "";
    if (syncId && !/^\d{1,20}$/.test(syncId)) {
      return Response.json({ error: "Printful sync variant IDs are numbers only." }, { status: 400 });
    }
    await sql(
      `update merch_variants set printful_sync_variant_id = $3
       where product_id = $1 and size = $2
         and product_id in (select id from merch_products where fulfillment <> 'self')`,
      [productId, size, syncId],
    );
  }
  return Response.json({ ok: true, readiness: await storeReadiness() });
}

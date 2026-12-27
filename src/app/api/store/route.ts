import { listMerchProducts, merchShippingCents, storeReadiness } from "@/lib/merch";

export const dynamic = "force-dynamic";

/** Public store catalog. Never exposes Printful IDs. */
export async function GET() {
  const [products, ready] = await Promise.all([listMerchProducts(), storeReadiness()]);
  return Response.json({
    open: ready.open,
    shippingCents: merchShippingCents(),
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      priceCents: p.price_cents,
      sizes: p.sizes,
      comingSoon: p.coming_soon,
      fulfillment: p.fulfillment,
      warranty: p.warranty,
    })),
  });
}

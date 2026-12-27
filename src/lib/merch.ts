import { sql, withTransaction } from "./db";
import { appOrigin, getStripe, stripeConfigured } from "./payments";

/**
 * Zippy merchandise store.
 * Checkout: Stripe Checkout on the owner's Stripe account (shipping address collected by Stripe).
 * Fulfillment: after checkout.session.completed, the order is created and confirmed in Printful.
 * All merch revenue belongs to the owner. Merch orders are separate from jobs, so no mechanic split applies.
 */

export const MERCH_SIZES = ["S", "M", "L", "XL", "2XL", "3XL"] as const;

/** Flat shipping charged at checkout, in cents. Free by default; override with MERCH_SHIPPING_CENTS. */
export function merchShippingCents(): number {
  const raw = process.env.MERCH_SHIPPING_CENTS?.trim();
  const n = raw ? Number(raw) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

export function printfulConfigured(): boolean {
  return Boolean(process.env.PRINTFUL_API_KEY?.trim());
}

export type MerchProduct = {
  id: string;
  name: string;
  description: string;
  price_cents: number;
  sizes: string[];
  coming_soon: boolean;
  sort_order: number;
  /** 'printful' = Printful prints and ships it; 'self' = Zippy ships it by hand. */
  fulfillment: string;
  /** Lifetime warranty terms shown on the listing; '' when the product has none. */
  warranty: string;
};

export type MerchVariant = { product_id: string; size: string; printful_sync_variant_id: string };

export async function listMerchProducts(): Promise<MerchProduct[]> {
  return sql<MerchProduct>(
    "select id, name, description, price_cents, sizes, coming_soon, sort_order, fulfillment, warranty from merch_products order by sort_order, id",
  );
}

export async function listMerchVariants(): Promise<MerchVariant[]> {
  return sql<MerchVariant>(
    "select product_id, size, printful_sync_variant_id from merch_variants order by product_id, size",
  );
}

export type StoreReadiness = {
  open: boolean;
  stripe: boolean;
  printful: boolean;
  missingVariants: string[];
};

/** The store sells only when Stripe, Printful and every sellable size's Printful sync variant ID are set. */
export async function storeReadiness(): Promise<StoreReadiness> {
  const stripe = stripeConfigured();
  const printful = printfulConfigured();
  const rows = await sql<{ product_id: string; size: string; name: string }>(
    `select v.product_id, v.size, p.name from merch_variants v join merch_products p on p.id = v.product_id
     where not p.coming_soon and p.fulfillment <> 'self' and btrim(v.printful_sync_variant_id) = '' order by p.sort_order, v.size`,
  );
  const missingVariants = rows.map((r) => (r.size ? `${r.name} (${r.size})` : r.name));
  // The store is open: customers pay by Scan to pay QR or Cash App, and the owner confirms payment on /admin.
  // Card checkout stays "coming soon" until Stripe is live.
  return { open: true, stripe, printful, missingVariants };
}

export type CartLine = { productId: string; size: string; quantity: number };

export function parseCart(input: unknown): { ok: true; lines: CartLine[] } | { ok: false; error: string } {
  if (!Array.isArray(input) || input.length === 0) return { ok: false, error: "Your cart is empty." };
  if (input.length > 30) return { ok: false, error: "Too many different items in one order." };
  const merged = new Map<string, CartLine>();
  for (const raw of input) {
    const item = (raw ?? {}) as Record<string, unknown>;
    const productId = typeof item.productId === "string" ? item.productId.trim() : "";
    const size = typeof item.size === "string" ? item.size.trim().toUpperCase() : "";
    const quantity = Number(item.quantity);
    if (!productId) return { ok: false, error: "Unknown product." };
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) return { ok: false, error: "Quantity must be between 1 and 20." };
    const key = productId + "|" + size;
    const prev = merged.get(key);
    const total = (prev?.quantity ?? 0) + quantity;
    if (total > 20) return { ok: false, error: "Quantity must be between 1 and 20." };
    merged.set(key, { productId, size, quantity: total });
  }
  return { ok: true, lines: [...merged.values()] };
}

/** Stripe line name: product names that already start with "Zippy" are not prefixed again. */
function stripeItemName(name: string): string {
  return /^zippy/i.test(name.trim()) ? name : `Zippy ${name}`;
}

type PricedLine = CartLine & { name: string; unitPriceCents: number; syncVariantId: string; fulfillment: string };

/** Products shown in the store but not for sale yet. */
const NOT_FOR_SALE = new Set(["ai-scanner"]);

async function priceCart(lines: CartLine[]): Promise<{ ok: true; lines: PricedLine[] } | { ok: false; error: string }> {
  const products = await listMerchProducts();
  const variants = await listMerchVariants();
  const priced: PricedLine[] = [];
  for (const line of lines) {
    const product = products.find((p) => p.id === line.productId);
    if (!product || product.coming_soon) return { ok: false, error: "That item is not available." };
    if (NOT_FOR_SALE.has(product.id)) return { ok: false, error: `${product.name} is coming soon and can't be ordered yet.` };
    const size = product.sizes.length > 0 ? line.size : "";
    if (product.sizes.length > 0 && !product.sizes.includes(size)) return { ok: false, error: `Choose a size for ${product.name}.` };
    const variant = variants.find((v) => v.product_id === product.id && v.size === size);
    const selfFulfilled = product.fulfillment === "self";
    priced.push({
      ...line,
      size,
      name: product.name,
      unitPriceCents: product.price_cents,
      // Self-fulfilled items never carry a Printful ID.
      syncVariantId: selfFulfilled ? "" : variant?.printful_sync_variant_id.trim() ?? "",
      fulfillment: selfFulfilled ? "self" : "printful",
    });
  }
  return { ok: true, lines: priced };
}

/** Create a pending merch order and a Stripe Checkout Session for it. */
export async function startMerchCheckout(
  request: Request,
  cart: unknown,
): Promise<{ url: string } | { error: string; status: number }> {
  const ready = await storeReadiness();
  if (!ready.open) return { error: "The Zippy Merch Store is opening soon.", status: 409 };
  const parsed = parseCart(cart);
  if (!parsed.ok) return { error: parsed.error, status: 400 };
  const priced = await priceCart(parsed.lines);
  if (!priced.ok) return { error: priced.error, status: 400 };
  if (priced.lines.some((l) => l.fulfillment !== "self" && !l.syncVariantId)) return { error: "The Zippy Merch Store is opening soon.", status: 409 };

  const subtotal = priced.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  const shipping = merchShippingCents();
  const orderId = crypto.randomUUID();
  await withTransaction(async (tx) => {
    await tx(
      "insert into merch_orders (id, status, amount_cents, shipping_cents) values ($1, 'pending_payment', $2, $3)",
      [orderId, subtotal + shipping, shipping],
    );
    for (const l of priced.lines) {
      await tx(
        `insert into merch_order_items (id, order_id, product_id, product_name, size, quantity, unit_price_cents, printful_sync_variant_id, fulfillment)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [crypto.randomUUID(), orderId, l.productId, l.name, l.size, l.quantity, l.unitPriceCents, l.syncVariantId, l.fulfillment],
      );
    }
  });

  const origin = appOrigin(request);
  const metadata = { kind: "merch", merchOrderId: orderId };
  try {
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      line_items: priced.lines.map((l) => ({
        quantity: l.quantity,
        price_data: {
          currency: "usd",
          unit_amount: l.unitPriceCents,
          product_data: { name: l.size ? `${stripeItemName(l.name)} – ${l.size}` : stripeItemName(l.name) },
        },
      })),
      shipping_address_collection: { allowed_countries: ["US"] },
      // Free shipping: no shipping line on the Stripe Checkout page.
      ...(shipping > 0
        ? {
            shipping_options: [
              {
                shipping_rate_data: {
                  type: "fixed_amount" as const,
                  display_name: "Standard shipping",
                  fixed_amount: { amount: shipping, currency: "usd" },
                },
              },
            ],
          }
        : {}),
      phone_number_collection: { enabled: true },
      metadata,
      payment_intent_data: { metadata },
      success_url: `${origin}/store?order=success`,
      cancel_url: `${origin}/store?order=cancelled`,
    });
    if (!session.url) throw new Error("Stripe did not return a checkout link.");
    await sql("update merch_orders set stripe_checkout_session_id = $2, updated_at = now() where id = $1", [orderId, session.id]);
    return { url: session.url };
  } catch (error) {
    await sql("delete from merch_orders where id = $1 and status = 'pending_payment'", [orderId]).catch(() => undefined);
    console.error("merch checkout failed", error);
    return { error: "Could not start checkout. Please try again.", status: 502 };
  }
}

export type MerchSession = {
  id: string;
  payment_status?: string | null;
  payment_intent?: string | { id: string } | null;
  amount_total?: number | null;
  metadata?: Record<string, string> | null;
  customer_details?: { email?: string | null; name?: string | null; phone?: string | null } | null;
  collected_information?: {
    shipping_details?: { name?: string | null; address?: Address | null } | null;
  } | null;
  /** Older Stripe API versions put shipping here. */
  shipping_details?: { name?: string | null; address?: Address | null } | null;
};

type Address = {
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
  country?: string | null;
};

export function isMerchSession(session: { metadata?: Record<string, string> | null }): boolean {
  return session.metadata?.kind === "merch";
}

type OrderRow = {
  id: string;
  status: string;
  printful_order_id: string;
  customer_email: string;
  customer_name: string;
  customer_phone: string;
  ship_line1: string;
  ship_line2: string;
  ship_city: string;
  ship_state: string;
  ship_postal: string;
  ship_country: string;
};

/**
 * Handle a paid merch Checkout Session: record payment + shipping address, then send to Printful.
 * Safe to call more than once for the same session (Stripe retries webhooks).
 */
export async function handleMerchCheckoutPaid(
  session: MerchSession,
  send: typeof sendOrderToPrintful = sendOrderToPrintful,
): Promise<{ handled: boolean; status?: string }> {
  if (session.payment_status && session.payment_status !== "paid") return { handled: false };
  const orderId = session.metadata?.merchOrderId ?? "";
  const found = await sql<{ id: string }>(
    "select id from merch_orders where stripe_checkout_session_id = $1 or id::text = $2 limit 1",
    [session.id, orderId],
  );
  const id = found[0]?.id;
  if (!id) return { handled: false };

  const ship = session.collected_information?.shipping_details ?? session.shipping_details ?? null;
  const a = ship?.address ?? {};
  const intentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? "";
  await sql(
    `update merch_orders set
       status = case when status in ('pending_payment', 'expired') then 'paid' else status end,
       stripe_checkout_session_id = $2,
       stripe_payment_intent_id = $3,
       amount_cents = coalesce($4, amount_cents),
       customer_email = $5, customer_name = $6, customer_phone = $7,
       ship_line1 = $8, ship_line2 = $9, ship_city = $10, ship_state = $11, ship_postal = $12, ship_country = $13,
       paid_at = coalesce(paid_at, now()), updated_at = now()
     where id = $1`,
    [
      id,
      session.id,
      intentId,
      typeof session.amount_total === "number" ? session.amount_total : null,
      session.customer_details?.email ?? "",
      ship?.name ?? session.customer_details?.name ?? "",
      session.customer_details?.phone ?? "",
      a.line1 ?? "",
      a.line2 ?? "",
      a.city ?? "",
      a.state ?? "",
      a.postal_code ?? "",
      a.country ?? "",
    ],
  );
  const status = await send(id);
  return { handled: true, status };
}

export async function handleMerchCheckoutExpired(session: { id: string }): Promise<void> {
  await sql(
    "update merch_orders set status = 'expired', updated_at = now() where stripe_checkout_session_id = $1 and status = 'pending_payment'",
    [session.id],
  );
}

export type PrintfulFetch = (url: string, init: RequestInit) => Promise<Response>;

function printfulBase(): string {
  return (process.env.PRINTFUL_API_BASE?.trim() || "https://api.printful.com").replace(/\/$/, "");
}

async function printfulRequest(
  path: string,
  init: RequestInit,
  fetcher: PrintfulFetch,
): Promise<{ ok: boolean; status: number; body: Record<string, unknown> }> {
  const headers: Record<string, string> = {
    authorization: `Bearer ${process.env.PRINTFUL_API_KEY?.trim() ?? ""}`,
    "content-type": "application/json",
  };
  const storeId = process.env.PRINTFUL_STORE_ID?.trim();
  if (storeId) headers["x-pf-store-id"] = storeId;
  const res = await fetcher(printfulBase() + path, { ...init, headers });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, body };
}

function printfulError(status: number, body: Record<string, unknown>): string {
  const err = body.error as { message?: string } | undefined;
  const result = body.result;
  const msg = err?.message || (typeof result === "string" ? result : "") || `HTTP ${status}`;
  return `Printful: ${msg}`.slice(0, 500);
}

/**
 * Create (as draft) and confirm a Printful order for a paid merch order.
 * Returns the resulting status. Never throws; failures are stored on the order for the owner to retry.
 */
export async function sendOrderToPrintful(orderId: string, fetcher: PrintfulFetch = fetch): Promise<string> {
  // Claim the order so two webhook deliveries can't create two Printful orders.
  const claimed = await sql<OrderRow>(
    `update merch_orders set attempts = attempts + 1, updated_at = now()
     where id = $1 and status in ('paid', 'failed')
     returning *`,
    [orderId],
  );
  const order = claimed[0];
  if (!order) {
    const rows = await sql<{ status: string }>("select status from merch_orders where id = $1", [orderId]);
    return rows[0]?.status ?? "missing";
  }
  const fail = async (message: string) => {
    await sql("update merch_orders set status = 'failed', error = $2, updated_at = now() where id = $1", [orderId, message.slice(0, 500)]);
    return "failed";
  };
  const allItems = await sql<{ quantity: number; printful_sync_variant_id: string; product_name: string; size: string; fulfillment: string }>(
    "select quantity, printful_sync_variant_id, product_name, size, fulfillment from merch_order_items where order_id = $1",
    [orderId],
  );
  if (allItems.length === 0) return fail("The order has no items.");
  // Items Zippy ships by hand are never sent to Printful; they show on /admin as "ship by hand".
  const selfItems = allItems.filter((i) => i.fulfillment === "self");
  const items = allItems.filter((i) => i.fulfillment !== "self");
  if (selfItems.length > 0) {
    await sql(
      "update merch_orders set self_fulfillment = case when self_fulfillment = 'shipped' then 'shipped' else 'to_ship' end, updated_at = now() where id = $1",
      [orderId],
    );
  }
  if (!order.ship_line1 || !order.ship_country) return fail("No shipping address was collected for this order.");
  if (items.length === 0) {
    // Only self-fulfilled items: nothing goes to Printful. Status stays 'paid'.
    await sql("update merch_orders set error = '', updated_at = now() where id = $1", [orderId]);
    return "to_ship";
  }
  if (!printfulConfigured()) return fail("Printful is not configured (PRINTFUL_API_KEY is missing).");
  const missing = items.filter((i) => !/^\d+$/.test(i.printful_sync_variant_id.trim()));
  if (missing.length > 0) {
    return fail("Missing Printful sync variant ID for " + missing.map((i) => i.product_name + (i.size ? " " + i.size : "")).join(", ") + ".");
  }

  try {
    let printfulId = order.printful_order_id;
    if (!printfulId) {
      const created = await printfulRequest(
        "/orders",
        {
          method: "POST",
          body: JSON.stringify({
            external_id: orderId.replace(/-/g, ""),
            recipient: {
              name: order.customer_name || "Zippy customer",
              address1: order.ship_line1,
              address2: order.ship_line2 || undefined,
              city: order.ship_city,
              state_code: order.ship_state || undefined,
              country_code: order.ship_country,
              zip: order.ship_postal,
              email: order.customer_email || undefined,
              phone: order.customer_phone || undefined,
            },
            items: items.map((i) => ({ sync_variant_id: Number(i.printful_sync_variant_id), quantity: i.quantity })),
          }),
        },
        fetcher,
      );
      const result = created.body.result as { id?: number | string } | undefined;
      if (!created.ok || !result?.id) {
        // A retry after a crash may hit "external_id already exists": look the order up instead.
        const lookup = await printfulRequest(`/orders/@${orderId.replace(/-/g, "")}`, { method: "GET" }, fetcher);
        const found = lookup.body.result as { id?: number | string } | undefined;
        if (!lookup.ok || !found?.id) return fail(printfulError(created.status, created.body));
        printfulId = String(found.id);
      } else {
        printfulId = String(result.id);
      }
      await sql("update merch_orders set printful_order_id = $2, updated_at = now() where id = $1", [orderId, printfulId]);
    }

    const confirmed = await printfulRequest(`/orders/${encodeURIComponent(printfulId)}/confirm`, { method: "POST" }, fetcher);
    const result = confirmed.body.result as { status?: string } | undefined;
    if (!confirmed.ok) {
      // Already confirmed earlier counts as success.
      const check = await printfulRequest(`/orders/${encodeURIComponent(printfulId)}`, { method: "GET" }, fetcher);
      const current = (check.body.result as { status?: string } | undefined)?.status ?? "";
      if (!check.ok || current === "" || current === "draft" || current === "failed") {
        return fail(printfulError(confirmed.status, confirmed.body));
      }
      await sql(
        "update merch_orders set status = 'sent_to_printful', printful_status = $2, error = '', sent_at = now(), updated_at = now() where id = $1",
        [orderId, current],
      );
      return "sent_to_printful";
    }
    await sql(
      "update merch_orders set status = 'sent_to_printful', printful_status = $2, error = '', sent_at = now(), updated_at = now() where id = $1",
      [orderId, result?.status ?? "pending"],
    );
    return "sent_to_printful";
  } catch (error) {
    return fail("Printful request failed: " + (error instanceof Error ? error.message : String(error)));
  }
}

export type MerchOrderInput = {
  items?: unknown;
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  line1?: unknown;
  line2?: unknown;
  city?: unknown;
  state?: unknown;
  postal?: unknown;
};

export type PlacedMerchOrder = {
  id: string;
  orderNumber: string;
  status: string;
  amountCents: number;
  shippingCents: number;
  items: { name: string; size: string; quantity: number; unitPriceCents: number }[];
};

const ORDER_NUMBER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function newOrderNumber(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let out = "";
  for (const b of bytes) out += ORDER_NUMBER_ALPHABET[b % ORDER_NUMBER_ALPHABET.length];
  return "ZM-" + out;
}

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

/**
 * Place a merch order paid by hand (Scan to pay QR or Cash App). Creates the order as
 * 'awaiting_payment'. Nothing is sent to Printful until the owner taps "Mark paid".
 */
export async function placeMerchOrder(input: MerchOrderInput, customerUserId: string | null = null): Promise<{ order: PlacedMerchOrder } | { error: string; status: number }> {
  const parsed = parseCart(input.items);
  if (!parsed.ok) return { error: parsed.error, status: 400 };
  const priced = await priceCart(parsed.lines);
  if (!priced.ok) return { error: priced.error, status: 400 };

  const name = text(input.name, 120);
  const email = text(input.email, 160).toLowerCase();
  const phone = text(input.phone, 40);
  const line1 = text(input.line1, 160);
  const line2 = text(input.line2, 160);
  const city = text(input.city, 80);
  const state = text(input.state, 40).toUpperCase();
  const postal = text(input.postal, 12);
  if (name.length < 2) return { error: "Enter your full name.", status: 400 };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid email address.", status: 400 };
  if (!line1 || !city || !state || !/^\d{5}(-\d{4})?$/.test(postal)) {
    return { error: "Enter your shipping address: street, city, state and 5-digit ZIP code.", status: 400 };
  }

  const subtotal = priced.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  const shipping = merchShippingCents();
  const orderId = crypto.randomUUID();
  let orderNumber = "";
  for (let attempt = 0; attempt < 5 && !orderNumber; attempt++) {
    const candidate = newOrderNumber();
    const taken = await sql<{ id: string }>("select id from merch_orders where order_number = $1", [candidate]);
    if (taken.length === 0) orderNumber = candidate;
  }
  if (!orderNumber) return { error: "Could not place the order. Please try again.", status: 500 };

  await withTransaction(async (tx) => {
    await tx(
      `insert into merch_orders (id, status, amount_cents, shipping_cents, order_number, payment_method,
         customer_email, customer_name, customer_phone, ship_line1, ship_line2, ship_city, ship_state, ship_postal, ship_country,
         customer_user_id)
       values ($1, 'awaiting_payment', $2, $3, $4, 'manual', $5, $6, $7, $8, $9, $10, $11, $12, 'US', $13)`,
      [orderId, subtotal + shipping, shipping, orderNumber, email, name, phone, line1, line2, city, state, postal, customerUserId],
    );
    for (const l of priced.lines) {
      await tx(
        `insert into merch_order_items (id, order_id, product_id, product_name, size, quantity, unit_price_cents, printful_sync_variant_id, fulfillment)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [crypto.randomUUID(), orderId, l.productId, l.name, l.size, l.quantity, l.unitPriceCents, l.syncVariantId, l.fulfillment],
      );
    }
  });
  return { order: (await getMerchOrderForCustomer(orderId))! };
}

/** Order summary for the customer's payment instructions page. No address or contact details. */
export async function getMerchOrderForCustomer(orderId: string): Promise<PlacedMerchOrder | null> {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return null;
  const rows = await sql<{ id: string; order_number: string; status: string; amount_cents: number; shipping_cents: number }>(
    "select id, order_number, status, amount_cents, shipping_cents from merch_orders where id = $1",
    [orderId],
  );
  const o = rows[0];
  if (!o) return null;
  const items = await sql<{ product_name: string; size: string; quantity: number; unit_price_cents: number }>(
    "select product_name, size, quantity, unit_price_cents from merch_order_items where order_id = $1 order by product_name, size",
    [orderId],
  );
  return {
    id: o.id,
    orderNumber: o.order_number,
    status: o.status,
    amountCents: o.amount_cents,
    shippingCents: o.shipping_cents,
    items: items.map((i) => ({ name: i.product_name, size: i.size, quantity: i.quantity, unitPriceCents: i.unit_price_cents })),
  };
}

/**
 * Owner tapped "Mark paid" on /admin. Only an 'awaiting_payment' order can be marked paid.
 * Then, and only then, Printful items are submitted to Printful and self-fulfilled items become "ship by hand".
 */
export async function markMerchOrderPaid(orderId: string): Promise<{ status: string } | { error: string; status: number }> {
  const updated = await sql<{ id: string }>(
    "update merch_orders set status = 'paid', paid_at = now(), updated_at = now() where id = $1 and status = 'awaiting_payment' returning id",
    [orderId],
  );
  if (updated.length === 0) {
    const rows = await sql<{ status: string }>("select status from merch_orders where id = $1", [orderId]);
    if (!rows[0]) return { error: "Unknown order.", status: 404 };
    return { error: "Only orders awaiting payment can be marked paid.", status: 400 };
  }
  const status = await sendOrderToPrintful(orderId);
  return { status };
}

/** Owner cancels an unpaid order. */
export async function cancelMerchOrder(orderId: string): Promise<{ status: string } | { error: string; status: number }> {
  const updated = await sql<{ id: string }>(
    "update merch_orders set status = 'cancelled', updated_at = now() where id = $1 and status = 'awaiting_payment' returning id",
    [orderId],
  );
  if (updated.length === 0) return { error: "Only orders awaiting payment can be cancelled.", status: 400 };
  return { status: "cancelled" };
}

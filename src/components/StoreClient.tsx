"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/Brand";
import { ContactFooter } from "@/components/ContactFooter";
import { api, money } from "@/lib/client";

type Product = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  sizes: string[];
  comingSoon: boolean;
  fulfillment?: string;
  warranty?: string;
};

type CartItem = { productId: string; size: string; quantity: number };

const ART: Record<string, string> = {
  tee: "Tee",
  polo: "Polo",
  hoodie: "Hoodie",
  jacket: "Jacket",
  hat: "Hat",
  sticker: "Sticker",
  coveralls: "Coveralls",
  gloves: "Gloves",
  "uv-flashlight": "UV light",
  "tool-set": "Tool set",
};

const MOCKUPS: Record<string, string> = {
  tee: "/merch/mockups/tee.webp",
  polo: "/merch/mockups/polo.webp",
  hoodie: "/merch/mockups/hoodie.webp",
  jacket: "/merch/mockups/jacket.webp",
  hat: "/merch/mockups/hat.webp",
  sticker: "/merch/mockups/sticker.webp",
  gloves: "/merch/mockups/gloves.webp",
  "uv-flashlight": "/merch/mockups/uv-flashlight.webp",
  "tool-set": "/merch/mockups/tool-set.webp",
};

export function StoreClient() {
  const [products, setProducts] = useState<Product[] | null>(null);
  const [shipping, setShipping] = useState(0);
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const [cart, setCart] = useState<CartItem[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState("");
  const [form, setForm] = useState({ name: "", email: "", phone: "", line1: "", line2: "", city: "", state: "", postal: "" });
  const router = useRouter();
  const field = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("order");
    if (q === "success") setBanner("Thank you! Your Zippy merch order is paid. We'll ship it to you.");
    if (q === "cancelled") setBanner("Checkout was cancelled. Your card was not charged.");
    api<{ open: boolean; shippingCents: number; products: Product[] }>("/api/store")
      .then((d) => {
        setProducts(d.products);
        setShipping(d.shippingCents);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const byId = useMemo(() => new Map((products ?? []).map((p) => [p.id, p])), [products]);
  const subtotal = cart.reduce((s, i) => s + (byId.get(i.productId)?.priceCents ?? 0) * i.quantity, 0);

  function add(p: Product) {
    const size = p.sizes.length > 0 ? sizes[p.id] ?? "" : "";
    if (p.sizes.length > 0 && !size) {
      setError(`Choose a size for the ${p.name}.`);
      return;
    }
    setError("");
    setCart((c) => {
      const i = c.findIndex((x) => x.productId === p.id && x.size === size);
      if (i >= 0) return c.map((x, j) => (j === i ? { ...x, quantity: Math.min(20, x.quantity + 1) } : x));
      return [...c, { productId: p.id, size, quantity: 1 }];
    });
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const d = await api<{ order: { id: string } }>("/api/store/order", { method: "POST", body: JSON.stringify({ items: cart, ...form }) });
      router.push("/store/order/" + d.order.id);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const sellable = (products ?? []).filter((p) => !p.comingSoon);
  const soon = (products ?? []).filter((p) => p.comingSoon);

  return (
    <main className="shell wide merch-shell">
      <header className="topbar">
        <Brand />
        <div className="row">
          <Link className="btn ghost" href="/">Home</Link>
          <Link className="btn primary" href="/login">Log in</Link>
        </div>
      </header>

      <section className="merch-hero">
        <img
          src="/merch/team-kit-1100.webp"
          srcSet="/merch/team-kit-700.webp 700w, /merch/team-kit-1100.webp 1100w, /merch/team-kit.webp 1408w"
          sizes="(max-width: 760px) 100vw, 760px"
          width={1408}
          height={1760}
          alt="Zippy Mobile Mechanics full team kit: coveralls, polo, t-shirt, hoodie, work jacket, gloves, UV flashlight, cap and sticker"
        />
        <div className="merch-hero-copy">
          <span className="pill">Zippy<sup className="tm">™</sup> Merch Store</span>
          <h1>Wear the Zippy team kit</h1>
          <p>Black and gold Zippy Mobile Mechanics gear. We come to you.</p>
        </div>
      </section>

      {banner ? <div className="notice" style={{ marginTop: 14 }}>{banner}</div> : null}
      {error ? <div className="error" style={{ marginTop: 14 }}>{error}</div> : null}

      <section className="stack" style={{ marginTop: 20 }}>
        <h2>Zippy gear</h2>
        {!products ? <p className="muted">Loading…</p> : null}
        <div className="merch-grid">
          {sellable.map((p) => (
            <article className="card merch-card" key={p.id} id={"merch-" + p.id}>
              {MOCKUPS[p.id] ? (
                <div className={"merch-art merch-art-photo merch-art-" + p.id}>
                  <img src={MOCKUPS[p.id]} width={800} height={800} alt={p.name + " mockup"} loading="lazy" />
                </div>
              ) : (
                <div className={"merch-art merch-art-" + p.id} aria-hidden="true">
                  <img src="/mascot/zippy-256.webp" width={96} height={96} alt="" loading="lazy" />
                  <span>{ART[p.id] ?? p.name}</span>
                </div>
              )}
              <h3>{p.name}</h3>
              <p className="muted merch-desc">{p.description}</p>
              <p className="merch-price">{money(p.priceCents)}</p>
              {p.warranty ? (
                <div className="merch-warranty">
                  <span className="pill gold-badge">Lifetime Warranty</span>
                  <p className="muted">{p.warranty}</p>
                </div>
              ) : null}
              {p.sizes.length > 0 ? (
                <div className="merch-sizes" role="group" aria-label={p.name + " size"}>
                  {p.sizes.map((s) => (
                    <button
                      type="button"
                      key={s}
                      className={"merch-size" + (sizes[p.id] === s ? " active" : "")}
                      aria-pressed={sizes[p.id] === s}
                      onClick={() => setSizes((m) => ({ ...m, [p.id]: s }))}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              ) : p.id === "uv-flashlight" || p.id === "tool-set" ? null : (
                <p className="muted merch-onesize">One size</p>
              )}
              <button type="button" className="btn primary block" onClick={() => add(p)}>Add to cart</button>
            </article>
          ))}
        </div>
      </section>

      {soon.length > 0 ? (
        <section className="stack" style={{ marginTop: 22 }}>
          <h2>Coming soon</h2>
          <div className="merch-grid">
            {soon.map((p) => (
              <article className="card merch-card merch-coming" key={p.id}>
                <div className="merch-art" aria-hidden="true">
                  <img src="/mascot/zippy-256.webp" width={96} height={96} alt="" loading="lazy" />
                  <span>{ART[p.id] ?? p.name}</span>
                </div>
                <h3>{p.name}</h3>
                <span className="pill ink">Coming soon</span>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className="card stack merch-cart" id="cart" style={{ marginTop: 22 }}>
          <h2>Your cart</h2>
          {cart.length === 0 ? <p className="muted">Your cart is empty.</p> : null}
          {cart.map((i) => (
            <div className="merch-cart-row" key={i.productId + i.size}>
              <span>{byId.get(i.productId)?.name}{i.size ? " · " + i.size : ""} × {i.quantity}</span>
              <span>{money((byId.get(i.productId)?.priceCents ?? 0) * i.quantity)}</span>
              <button type="button" className="btn ghost" onClick={() => setCart((c) => c.filter((x) => x !== i))}>Remove</button>
            </div>
          ))}
          {cart.length > 0 ? (
            <>
              <p className="muted">Subtotal {money(subtotal)} · {shipping > 0 ? "Shipping " + money(shipping) : "Free shipping"} · Total {money(subtotal + shipping)}</p>
              <form className="merch-checkout-form" onSubmit={(e) => void placeOrder(e)}>
                <h3 style={{ margin: 0 }}>Shipping details</h3>
                <label>Full name<input required autoComplete="name" value={form.name} onChange={field("name")} /></label>
                <div className="merch-two">
                  <label>Email<input required type="email" autoComplete="email" value={form.email} onChange={field("email")} /></label>
                  <label>Phone (optional)<input type="tel" autoComplete="tel" value={form.phone} onChange={field("phone")} /></label>
                </div>
                <label>Street address<input required autoComplete="address-line1" value={form.line1} onChange={field("line1")} /></label>
                <label>Apt, suite (optional)<input autoComplete="address-line2" value={form.line2} onChange={field("line2")} /></label>
                <div className="merch-two">
                  <label>City<input required autoComplete="address-level2" value={form.city} onChange={field("city")} /></label>
                  <label>State<input required autoComplete="address-level1" maxLength={2} placeholder="IL" value={form.state} onChange={field("state")} /></label>
                </div>
                <label>ZIP code<input required autoComplete="postal-code" inputMode="numeric" value={form.postal} onChange={field("postal")} /></label>
                <p className="muted">Pay by Scan to pay QR or Cash App $ZippyMechanics on the next page. Card payments coming soon.</p>
                <p className="muted">Orders ship after payment is confirmed.</p>
                <button type="submit" className="btn primary block" disabled={busy}>
                  {busy ? "Placing order…" : "Place order · " + money(subtotal + shipping)}
                </button>
              </form>
            </>
          ) : null}
      </section>

      <p className="footer-note" style={{ marginTop: 22 }}>Merch orders are sold and shipped by Zippy Mechanics. Questions? <Link href="/support">Contact Zippy support</Link>.</p>
      <ContactFooter />
    </main>
  );
}

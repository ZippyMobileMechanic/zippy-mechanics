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
  "ai-scanner": "AI Scanner",
};

const CART_KEY = "zippy-merch-cart";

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
  "ai-scanner": "/merch/mockups/ai-scanner.webp",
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
  const [sizePrompt, setSizePrompt] = useState<Record<string, boolean>>({});
  const [added, setAdded] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState("");
  const [cartLoaded, setCartLoaded] = useState(false);
  const [user, setUser] = useState<{ id: string; name: string; email: string; phone: string } | null>(null);
  const [userLoaded, setUserLoaded] = useState(false);
  const [accountMode, setAccountMode] = useState<"signup" | "login">("signup");
  const [account, setAccount] = useState({ name: "", email: "", password: "", phone: "" });
  const [accountError, setAccountError] = useState("");
  const [showAccount, setShowAccount] = useState(false);
  const accountField = (k: keyof typeof account) => (e: React.ChangeEvent<HTMLInputElement>) => setAccount((a) => ({ ...a, [k]: e.target.value }));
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

  // Keep the cart across sign-up, log in and page reloads.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) ?? "[]") as CartItem[];
      if (Array.isArray(saved)) {
        setCart(saved.filter((i) => i && typeof i.productId === "string" && i.productId !== "ai-scanner" && Number.isInteger(i.quantity) && i.quantity > 0).map((i) => ({ productId: i.productId, size: typeof i.size === "string" ? i.size : "", quantity: Math.min(20, i.quantity) })));
      }
    } catch {
      // Ignore unreadable saved carts.
    }
    setCartLoaded(true);
    api<{ user: { id: string; name: string; email: string; phone: string } | null }>("/api/me")
      .then((d) => setUser(d.user))
      .catch(() => setUser(null))
      .finally(() => setUserLoaded(true));
  }, []);

  useEffect(() => {
    if (!cartLoaded) return;
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      // Storage may be unavailable (private mode); the cart still works for this visit.
    }
  }, [cart, cartLoaded]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  // Prefill checkout contact details from the signed-in account.
  useEffect(() => {
    if (!user) return;
    setForm((f) => ({ ...f, name: f.name || user.name || "", email: f.email || user.email || "", phone: f.phone || user.phone || "" }));
  }, [user]);

  const byId = useMemo(() => new Map((products ?? []).map((p) => [p.id, p])), [products]);
  const subtotal = cart.reduce((s, i) => s + (byId.get(i.productId)?.priceCents ?? 0) * i.quantity, 0);

  function add(p: Product) {
    const size = p.sizes.length > 0 ? sizes[p.id] ?? "" : "";
    if (p.sizes.length > 0 && !size) {
      // Show the prompt on the product card itself, where the shopper is looking.
      setSizePrompt((m) => ({ ...m, [p.id]: true }));
      return;
    }
    setSizePrompt((m) => ({ ...m, [p.id]: false }));
    setError("");
    setCart((c) => {
      const i = c.findIndex((x) => x.productId === p.id && x.size === size);
      if (i >= 0) return c.map((x, j) => (j === i ? { ...x, quantity: Math.min(20, x.quantity + 1) } : x));
      return [...c, { productId: p.id, size, quantity: 1 }];
    });
    setAdded((m) => ({ ...m, [p.id]: true }));
    setTimeout(() => setAdded((m) => ({ ...m, [p.id]: false })), 1800);
    setToast(`Added to cart: ${p.name}${size ? " (" + size + ")" : ""}`);
  }

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);

  async function submitAccount(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setAccountError("");
    try {
      if (accountMode === "signup") {
        await api("/api/auth/signup", {
          method: "POST",
          body: JSON.stringify({ name: account.name || form.name, email: account.email || form.email, password: account.password, phone: account.phone || form.phone, role: "customer" }),
        });
      } else {
        await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email: account.email, password: account.password }) });
      }
      const me = await api<{ user: { id: string; name: string; email: string; phone: string } | null }>("/api/me");
      setUser(me.user);
      setAccount((a) => ({ ...a, password: "" }));
      setToast(accountMode === "signup" ? "Account created. Tap Place order to finish." : "Logged in. Tap Place order to finish.");
    } catch (err) {
      setAccountError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    if (!user) {
      setBusy(false);
      setShowAccount(true);
      setTimeout(() => document.getElementById("checkout-account")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
      return;
    }
    try {
      const d = await api<{ order: { id: string } }>("/api/store/order", { method: "POST", body: JSON.stringify({ items: cart, ...form }) });
      try {
        localStorage.removeItem(CART_KEY);
      } catch {
        // ignore
      }
      setCart([]);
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
          <a className="btn primary merch-cart-link" href="#cart">Cart <span className="merch-cart-badge" data-cart-count>{cartCount}</span></a>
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
              {p.id === "ai-scanner" ? (
                <>
                  <p style={{ margin: "4px 0" }}><span className="pill gold-badge">Coming soon – in development</span></p>
                  <p style={{ margin: "4px 0" }}><Link href="/scanner">Scan my car — free with sign up</Link></p>
                </>
              ) : null}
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
                      onClick={() => {
                        setSizes((m) => ({ ...m, [p.id]: s }));
                        setSizePrompt((m) => ({ ...m, [p.id]: false }));
                      }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              ) : p.id === "uv-flashlight" || p.id === "tool-set" ? null : (
                <p className="muted merch-onesize">One size</p>
              )}
              {sizePrompt[p.id] ? <p className="error merch-size-prompt" role="alert">Choose a size</p> : null}
              {p.id === "ai-scanner" ? (
                <button type="button" className="btn secondary block" disabled aria-disabled="true" data-coming-soon>Coming soon</button>
              ) : (
                <button type="button" className="btn primary block" onClick={() => add(p)}>{added[p.id] ? "Added to cart ✓" : "Add to cart"}</button>
              )}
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
                {userLoaded && !user ? (
                  <p className="muted">Next: create your free account to finish checkout.</p>
                ) : null}
                {user ? (
                  <>
                    <p className="muted">Signed in as {user.email}.</p>
                    <button type="submit" className="btn primary block" disabled={busy}>
                      {busy ? "Placing order…" : "Place order · " + money(subtotal + shipping)}
                    </button>
                  </>
                ) : (
                  <button type="submit" className="btn primary block" disabled={busy || !userLoaded}>
                    Continue to free account · {money(subtotal + shipping)}
                  </button>
                )}
              </form>
              {userLoaded && !user && showAccount ? (
                <form className="merch-checkout-form merch-account" id="checkout-account" onSubmit={(e) => void submitAccount(e)}>
                  <h3 style={{ margin: 0 }}>{accountMode === "signup" ? "Create your free account to finish checkout" : "Log in to finish checkout"}</h3>
                  <p className="muted">Your cart is saved. {accountMode === "signup" ? "The account is free." : ""}</p>
                  {accountMode === "signup" ? (
                    <>
                      <label>Name<input required autoComplete="name" value={account.name || form.name} onChange={accountField("name")} /></label>
                      <label>Email<input required type="email" autoComplete="email" value={account.email || form.email} onChange={accountField("email")} /></label>
                      <label>Phone (optional)<input type="tel" autoComplete="tel" value={account.phone || form.phone} onChange={accountField("phone")} /></label>
                    </>
                  ) : (
                    <label>Email<input required type="email" autoComplete="email" value={account.email} onChange={accountField("email")} /></label>
                  )}
                  <label>Password<input required type="password" minLength={accountMode === "signup" ? 8 : undefined} autoComplete={accountMode === "signup" ? "new-password" : "current-password"} value={account.password} onChange={accountField("password")} /></label>
                  {accountError ? <div className="error" role="alert">{accountError}</div> : null}
                  <button type="submit" className="btn primary block" disabled={busy}>
                    {busy ? "Please wait…" : accountMode === "signup" ? "Create free account" : "Log in"}
                  </button>
                  <button type="button" className="btn ghost block" onClick={() => { setAccountMode((m) => (m === "signup" ? "login" : "signup")); setAccountError(""); }}>
                    {accountMode === "signup" ? "Already have an account? Log in" : "New here? Create your free account"}
                  </button>
                </form>
              ) : null}
            </>
          ) : null}
      </section>

      <p className="footer-note" style={{ marginTop: 22 }}>Merch orders are sold and shipped by Zippy Mechanics. Questions? <Link href="/support">Contact Zippy support</Link>.</p>
      {toast ? (
        <div className="merch-toast" role="status" data-toast>
          <span>{toast}</span>
          {toast.startsWith("Added to cart") ? <a href="#cart">View cart ({cartCount})</a> : null}
        </div>
      ) : null}
      <ContactFooter />
    </main>
  );
}

-- Zippy merchandise store: products (owner-editable prices), Printful sync variant IDs per size,
-- merch orders (paid through Stripe Checkout, sent to Printful) and "Notify me" sign-ups.
-- Merch revenue goes entirely to the owner; merch orders are never linked to jobs or mechanic payouts.
-- Safe to run more than once.

create table if not exists merch_products (
  id text primary key,
  name text not null,
  description text not null default '',
  price_cents integer not null check (price_cents >= 0),
  sizes text[] not null default '{}',
  coming_soon boolean not null default false,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists merch_variants (
  product_id text not null references merch_products(id) on delete cascade,
  size text not null default '',
  printful_sync_variant_id text not null default '',
  primary key (product_id, size)
);

insert into merch_products (id, name, description, price_cents, sizes, coming_soon, sort_order) values
  ('tee', 'T-shirt', 'Black tee with gold "ZIPPY Mobile Mechanics – We Come To You" print.', 2999, '{S,M,L,XL,2XL,3XL}', false, 1),
  ('polo', 'Polo', 'Black polo with the Zippy logo embroidered on the left chest.', 3999, '{S,M,L,XL,2XL,3XL}', false, 2),
  ('hoodie', 'Hoodie', 'Black pullover hoodie with the gold Zippy logo.', 5499, '{S,M,L,XL,2XL,3XL}', false, 3),
  ('jacket', 'Work jacket', 'Black work jacket with the Zippy logo embroidered.', 8999, '{S,M,L,XL,2XL,3XL}', false, 4),
  ('hat', 'Snapback / dad hat', 'Black hat with the Zippy logo embroidered on the front.', 2999, '{}', false, 5),
  ('sticker', 'Sticker / decal', 'Zippy logo sticker for your car, toolbox or laptop.', 599, '{}', false, 6),
  ('coveralls', 'Coveralls', 'Zippy mechanic coveralls.', 0, '{}', true, 7),
  ('gloves', 'Mechanic gloves', 'Zippy mechanic gloves.', 0, '{}', true, 8),
  ('uv-flashlight', 'UV flashlight', 'Zippy UV flashlight.', 0, '{}', true, 9)
on conflict (id) do nothing;

insert into merch_variants (product_id, size)
select p.id, s.size
from merch_products p
cross join lateral unnest(case when cardinality(p.sizes) = 0 then array[''] else p.sizes end) as s(size)
where not p.coming_soon
on conflict (product_id, size) do nothing;

create table if not exists merch_orders (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'paid', 'sent_to_printful', 'failed', 'expired')),
  stripe_checkout_session_id text unique,
  stripe_payment_intent_id text not null default '',
  amount_cents integer not null default 0,
  shipping_cents integer not null default 0,
  customer_email text not null default '',
  customer_name text not null default '',
  customer_phone text not null default '',
  ship_line1 text not null default '',
  ship_line2 text not null default '',
  ship_city text not null default '',
  ship_state text not null default '',
  ship_postal text not null default '',
  ship_country text not null default '',
  printful_order_id text not null default '',
  printful_status text not null default '',
  error text not null default '',
  attempts integer not null default 0,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  sent_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists merch_orders_created_idx on merch_orders (created_at desc);

create table if not exists merch_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references merch_orders(id) on delete cascade,
  product_id text not null,
  product_name text not null,
  size text not null default '',
  quantity integer not null check (quantity > 0),
  unit_price_cents integer not null,
  printful_sync_variant_id text not null default ''
);
create index if not exists merch_order_items_order_idx on merch_order_items (order_id);

create table if not exists merch_notify (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);

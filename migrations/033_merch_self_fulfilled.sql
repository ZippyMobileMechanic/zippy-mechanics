-- Zippy Merch Store: Zippy™ UV Flashlight and Zippy™ Mechanic Gloves become real listings.
-- These two are fulfilled by Zippy itself (shipped by hand), not by Printful.
-- fulfillment: 'printful' (default) or 'self'. warranty: text shown on the listing ('' = none).
-- merch_order_items.fulfillment snapshots the product's fulfillment at checkout.
-- merch_orders.self_fulfillment: '' (no self-fulfilled items), 'to_ship' (owner ships by hand), 'shipped'.
-- Idempotent.

alter table merch_products add column if not exists fulfillment text not null default 'printful';
alter table merch_products add column if not exists warranty text not null default '';
alter table merch_order_items add column if not exists fulfillment text not null default 'printful';
alter table merch_orders add column if not exists self_fulfillment text not null default '';
alter table merch_orders add column if not exists self_shipped_at timestamptz;

update merch_products set
  name = 'Zippy™ UV Flashlight',
  description = '365nm UV leak-detection flashlight in black with the gold ZIPPY logo.',
  price_cents = 2999,
  sizes = '{}',
  coming_soon = false,
  fulfillment = 'self',
  warranty = 'Lifetime warranty against defects in materials and workmanship (LEDs, switch, housing). If it fails, we''ll replace it free. Batteries, drops, water damage and misuse aren''t covered. To claim, email zippymechanicsupport@gmail.com with your order number and a photo.',
  sort_order = 9,
  updated_at = now()
where id = 'uv-flashlight';

update merch_products set
  name = 'Zippy™ Mechanic Gloves',
  description = 'Black cow-palm mechanic gloves with the gold Zippy logo.',
  price_cents = 7999,
  sizes = '{S,M,L,XL,2XL}',
  coming_soon = false,
  fulfillment = 'self',
  warranty = 'Lifetime warranty against defects in materials and workmanship (stitching, seams, logo). If they fail, we''ll replace them free. Normal wear, cuts, burns and misuse aren''t covered. To claim, email zippymechanicsupport@gmail.com with your order number and a photo.',
  sort_order = 8,
  updated_at = now()
where id = 'gloves';

-- Size rows for the gloves and a one-size row for the UV flashlight. No Printful ID: Zippy ships these.
insert into merch_variants (product_id, size)
select p.id, s.size
from merch_products p
cross join lateral unnest(case when cardinality(p.sizes) = 0 then array[''] else p.sizes end) as s(size)
where p.id in ('gloves', 'uv-flashlight')
on conflict (product_id, size) do nothing;

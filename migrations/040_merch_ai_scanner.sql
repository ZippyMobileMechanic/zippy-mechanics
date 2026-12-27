-- Zippy Merch Store: add the Zippy™ AI Scanner ($99.99, one size, free shipping).
-- Bluetooth OBD2 scanner that pairs with the Zippy app (/scanner).
-- Fulfilled by Zippy itself (shipped by hand), not by Printful. No warranty.
-- Idempotent.

insert into merch_products (id, name, description, price_cents, sizes, coming_soon, sort_order, fulfillment, warranty)
values (
  'ai-scanner',
  'Zippy™ AI Scanner',
  'Bluetooth OBD2 scanner that plugs into your car''s OBD-II port and pairs with the Zippy app. Read your check engine codes (stored, pending and permanent), VIN and battery voltage, and see each code explained in plain English with likely causes and severity. Works with most 1996 and newer cars. Pairs in Chrome on Android and computers; on iPhone you can enter codes by hand. Free shipping.',
  9999,
  '{}',
  false,
  11,
  'self',
  ''
)
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  price_cents = excluded.price_cents,
  sizes = excluded.sizes,
  coming_soon = excluded.coming_soon,
  sort_order = excluded.sort_order,
  fulfillment = excluded.fulfillment,
  warranty = excluded.warranty,
  updated_at = now();

-- One-size row. No Printful ID: Zippy ships this.
insert into merch_variants (product_id, size) values ('ai-scanner', '')
on conflict (product_id, size) do nothing;

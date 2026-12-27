-- Zippy Merch Store: add the Zippy™ 129-Piece Tool Set ($199.00, one size).
-- Fulfilled by Zippy itself (shipped by hand), not by Printful. No warranty.
-- Idempotent.

insert into merch_products (id, name, description, price_cents, sizes, coming_soon, sort_order, fulfillment, warranty)
values (
  'tool-set',
  'Zippy™ 129-Piece Tool Set',
  '129 pieces including pliers, adjustable wrench, hammer, screwdriver bits, hex keys, level, tape measure, crimping tool and utility knife, in a black hard carry case (10.6" x 8.6" x 2.25") with the Zippy logo on the lid.',
  19900,
  '{}',
  false,
  10,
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
insert into merch_variants (product_id, size) values ('tool-set', '')
on conflict (product_id, size) do nothing;

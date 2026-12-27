-- Zippy Merch Store: doubled retail prices to offset shipping (shipping is now free).
-- Exact prices by product ID, idempotent.
update merch_products set price_cents = 5999, updated_at = now() where id = 'tee' and price_cents <> 5999;
update merch_products set price_cents = 7999, updated_at = now() where id = 'polo' and price_cents <> 7999;
update merch_products set price_cents = 10999, updated_at = now() where id = 'hoodie' and price_cents <> 10999;
update merch_products set price_cents = 17999, updated_at = now() where id = 'jacket' and price_cents <> 17999;
update merch_products set price_cents = 5999, updated_at = now() where id = 'hat' and price_cents <> 5999;
update merch_products set price_cents = 1199, updated_at = now() where id = 'sticker' and price_cents <> 1199;

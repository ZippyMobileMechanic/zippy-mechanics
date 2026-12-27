-- Zippy Merch Store: Printful sync variant IDs for the six products created in Printful store 19296898.
-- Exact IDs, idempotent. Owner desk -> Merch Store shows these filled in.

update merch_variants set printful_sync_variant_id = v.id
from (values
  ('tee', 'S', '5744603791'),
  ('tee', 'M', '5744603792'),
  ('tee', 'L', '5744603793'),
  ('tee', 'XL', '5744603794'),
  ('tee', '2XL', '5744603795'),
  ('tee', '3XL', '5744603796'),
  ('polo', 'S', '5744603997'),
  ('polo', 'M', '5744603998'),
  ('polo', 'L', '5744603999'),
  ('polo', 'XL', '5744604000'),
  ('polo', '2XL', '5744604001'),
  ('polo', '3XL', '5744604002'),
  ('hoodie', 'S', '5744604006'),
  ('hoodie', 'M', '5744604007'),
  ('hoodie', 'L', '5744604008'),
  ('hoodie', 'XL', '5744604010'),
  ('hoodie', '2XL', '5744604012'),
  ('hoodie', '3XL', '5744604014'),
  ('jacket', 'S', '5744604023'),
  ('jacket', 'M', '5744604024'),
  ('jacket', 'L', '5744604025'),
  ('jacket', 'XL', '5744604026'),
  ('jacket', '2XL', '5744604027'),
  ('jacket', '3XL', '5744604028'),
  ('hat', '', '5744604116'),
  ('sticker', '', '5744604140')
) as v(product_id, size, id)
where merch_variants.product_id = v.product_id and merch_variants.size = v.size;

-- Descriptions now match the Printful products: tee and hoodie printed front and back;
-- polo and hat embroidered with the gold Zippy wordmark; jacket is a black bomber with a left-chest print.
update merch_products set description = 'Black tee with the Zippy logo printed on the front and back.', updated_at = now() where id = 'tee';
update merch_products set description = 'Black polo with the gold Zippy logo embroidered on the left chest.', updated_at = now() where id = 'polo';
update merch_products set description = 'Black pullover hoodie with the Zippy logo printed on the front and back.', updated_at = now() where id = 'hoodie';
update merch_products set description = 'Black bomber jacket with the gold Zippy logo printed on the left chest.', updated_at = now() where id = 'jacket';
update merch_products set description = 'Black snapback with the gold Zippy logo embroidered on the front.', updated_at = now() where id = 'hat';
update merch_products set description = 'Kiss-cut 4x4 inch Zippy logo sticker for your car, toolbox or laptop.', updated_at = now() where id = 'sticker';

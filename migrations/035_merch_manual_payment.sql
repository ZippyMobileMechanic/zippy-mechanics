-- Zippy Merch Store: open the store with manual payment (Scan to pay QR or Cash App $ZippyMechanics).
-- The customer places the order and pays with the order number in the payment note.
-- status 'awaiting_payment': placed, not yet paid. The owner taps "Mark paid" on /admin.
-- status 'cancelled': an unpaid order the owner cancelled.
-- Only after Mark paid (status 'paid') can an order be sent to Printful.
-- order_number: short code the customer puts in the payment note (e.g. ZM-7K3QPD).
-- payment_method: 'manual' for QR / Cash App orders, 'stripe' for card checkout.
-- Idempotent.

alter table merch_orders drop constraint if exists merch_orders_status_check;
alter table merch_orders add constraint merch_orders_status_check
  check (status in ('pending_payment', 'awaiting_payment', 'paid', 'sent_to_printful', 'failed', 'expired', 'cancelled'));

alter table merch_orders add column if not exists order_number text not null default '';
alter table merch_orders add column if not exists payment_method text not null default 'stripe';

create unique index if not exists merch_orders_order_number_idx on merch_orders (order_number) where order_number <> '';

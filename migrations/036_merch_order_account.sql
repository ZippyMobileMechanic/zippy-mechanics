-- Zippy Merch Store: link merch orders to the customer's free Zippy account.
-- Checkout requires a signed-in account (created or logged in at the end of checkout).
-- customer_user_id is null for orders placed before this change.
-- Idempotent.

alter table merch_orders add column if not exists customer_user_id uuid references users(id) on delete set null;
create index if not exists merch_orders_customer_user_idx on merch_orders (customer_user_id);

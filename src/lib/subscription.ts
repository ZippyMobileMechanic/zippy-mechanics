import { sql } from "./db";
import { SUBSCRIPTION_DAYS, SUBSCRIPTION_PRICE_CENTS } from "./pricing";

export type SubscriptionRow = {
  id: string;
  user_id: string;
  status: string;
  price_cents: number;
  starts_at: string;
  ends_at: string;
  payment_provider: string;
  payment_reference: string;
};

export async function activeSubscription(userId: string): Promise<SubscriptionRow | null> {
  await sql(
    `update customer_subscriptions
     set status = 'expired'
     where user_id = $1 and status = 'active' and ends_at <= now()`,
    [userId],
  );
  const rows = await sql<SubscriptionRow>(
    `select id, user_id, status, price_cents, starts_at, ends_at, payment_provider, payment_reference
     from customer_subscriptions
     where user_id = $1 and status = 'active' and ends_at > now()
     order by ends_at desc
     limit 1`,
    [userId],
  );
  return rows[0] ?? null;
}

export async function startSubscription(input: {
  userId: string;
  provider: string;
  reference: string;
}): Promise<SubscriptionRow> {
  const current = await activeSubscription(input.userId);
  const starts = current ? new Date(current.ends_at) : new Date();
  const ends = new Date(starts.getTime() + SUBSCRIPTION_DAYS * 24 * 60 * 60 * 1000);
  const id = crypto.randomUUID();
  await sql(
    `insert into customer_subscriptions (
       id, user_id, status, price_cents, starts_at, ends_at, payment_provider, payment_reference
     ) values ($1, $2, 'active', $3, $4, $5, $6, $7)`,
    [id, input.userId, SUBSCRIPTION_PRICE_CENTS, starts.toISOString(), ends.toISOString(), input.provider, input.reference],
  );
  if (current) {
    await sql("update customer_subscriptions set status = 'expired' where id = $1", [current.id]);
  }
  const rows = await sql<SubscriptionRow>(
    `select id, user_id, status, price_cents, starts_at, ends_at, payment_provider, payment_reference
     from customer_subscriptions where id = $1`,
    [id],
  );
  return rows[0];
}

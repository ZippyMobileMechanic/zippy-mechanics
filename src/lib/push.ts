import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateVAPIDKeys, sendNotification, setVapidDetails } from "web-push";
import { sql } from "./db";

type VapidKeys = { publicKey: string; privateKey: string };

let cached: VapidKeys | null = null;

export async function vapidKeys(): Promise<VapidKeys | null> {
  if (cached) return cached;
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() ?? "";
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim() ?? "";
  if (publicKey && privateKey) {
    cached = { publicKey, privateKey };
    return cached;
  }
  if (process.env.CURSOR_APP_ID) return null;

  const file = path.join(process.cwd(), ".data", "vapid.json");
  try {
    const saved = JSON.parse(await readFile(file, "utf8")) as VapidKeys;
    if (saved.publicKey && saved.privateKey) {
      cached = saved;
      return cached;
    }
  } catch {
    // First local start generates keys that stay out of the repo.
  }
  const generated = generateVAPIDKeys();
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(generated), { mode: 0o600 });
  cached = generated;
  return cached;
}

export async function notifyUser(userId: string, title: string, body: string, url: string): Promise<void> {
  await sql(
    "insert into notifications (id, user_id, title, body, url) values ($1, $2, $3, $4, $5)",
    [crypto.randomUUID(), userId, title, body, url],
  );
  const keys = await vapidKeys();
  if (!keys) return;
  setVapidDetails("mailto:michael@zippymechanics.local", keys.publicKey, keys.privateKey);
  const subs = await sql<{ id: string; endpoint: string; p256dh: string; auth: string }>(
    "select id, endpoint, p256dh, auth from push_subscriptions where user_id = $1",
    [userId],
  );
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify({ title, body, url }),
        );
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await sql("delete from push_subscriptions where id = $1", [sub.id]);
        }
      }
    }),
  );
}

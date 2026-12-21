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
  setVapidDetails("mailto:zippymobilemechanicowner@gmail.com", keys.publicKey, keys.privateKey);
  const subs = await sql<{ id: string; endpoint: string; p256dh: string; auth: string }>(
    "select id, endpoint, p256dh, auth from push_subscriptions where user_id = $1",
    [userId],
  );
  await deliverNativePush(userId, title, body, url);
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

async function deliverNativePush(userId: string, title: string, body: string, url: string): Promise<void> {
  const tokens = await sql<{ platform: string; token: string }>(
    "select platform, token from native_push_tokens where user_id = $1",
    [userId],
  );
  if (tokens.length === 0) return;
  const fcm = process.env.FCM_SERVER_KEY?.trim() ?? "";
  const apns = process.env.APNS_KEY_ID?.trim() ?? "";
  if (!fcm && !apns) {
    // Provider keys are stubbed until Michael adds Firebase and Apple push credentials.
    return;
  }
  // Real FCM/APNs delivery is wired after the store credentials exist.
  void title;
  void body;
  void url;
}

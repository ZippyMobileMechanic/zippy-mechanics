import { createHash, timingSafeEqual } from "node:crypto";
import { currentUser } from "@/lib/auth";
import { sendTestEmail } from "@/lib/agreement";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

// Temporary, single-use credential for the initial live check. Only its hash is stored.
const INITIAL_CHECK_ID = "initial-email-check-2026-12-30";
const INITIAL_CHECK_HASH = "6d31db1bcf89c74368e3e96285c1cbc8166d98189bfdc5569f40abafd7c59c99";
const INITIAL_CHECK_EXPIRES = Date.parse("2026-12-30T17:12:48.986Z");

let busy = false;
let lastSent = 0;

function validInitialCheck(token: string): boolean {
  if (Date.now() >= INITIAL_CHECK_EXPIRES) return false;
  const actual = createHash("sha256").update(token).digest();
  return timingSafeEqual(actual, Buffer.from(INITIAL_CHECK_HASH, "hex"));
}

/** Owner only: send one fixed test email to Zippy Support. */
export async function POST(request: Request) {
  const token = request.headers.get("x-zippy-email-check");
  let initial = false;
  if (token !== null) {
    if (!validInitialCheck(token)) {
      return Response.json({ error: "You do not have access to that." }, { status: 403 });
    }
    initial = true;
  } else {
    const user = await currentUser();
    if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });
    if (user.role !== "admin") return Response.json({ error: "Only the owner can send a test email." }, { status: 403 });
    if (request.headers.get("sec-fetch-site") === "cross-site") {
      return Response.json({ error: "You do not have access to that." }, { status: 403 });
    }
  }

  if (busy || Date.now() - lastSent < 30_000) {
    return Response.json({ error: "Please wait 30 seconds before sending another test email." }, { status: 429 });
  }
  busy = true;
  try {
    if (initial) {
      const claimed = await sql<{ id: string }>(
        "insert into email_test_claims (id) values ($1) on conflict (id) do nothing returning id",
        [INITIAL_CHECK_ID],
      );
      if (!claimed.length) {
        return Response.json({ error: "The initial email check was already run. Sign in as the owner to test again." }, { status: 403 });
      }
    }
    lastSent = Date.now();
    const result = await sendTestEmail();
    const line = "test email to zippymechanicsupport@gmail.com: " + result.status + (result.detail ? " (" + result.detail + ")" : "");
    if (result.status === "sent") console.info(line);
    else console.error(line);
    if (initial) {
      try {
        await sql("update email_test_claims set status = $2, detail = $3 where id = $1", [INITIAL_CHECK_ID, result.status, result.detail]);
      } catch {
        console.error("test email: could not record the initial check result");
      }
    }
    if (result.status !== "sent") {
      return Response.json({ ok: false, error: "Test email was not sent. " + result.detail, email: result }, { status: 502 });
    }
    return Response.json({ ok: true, message: "Test email sent to zippymechanicsupport@gmail.com.", email: result });
  } finally {
    busy = false;
  }
}

import { sql } from "./db";
import { AGREEMENT_SIGN_PATH, AGREEMENT_VERSION, agreementPlainText } from "./agreement-copy";

export { AGREEMENT_VERSION } from "./agreement-copy";

export const AGREEMENT_REQUIRED_MESSAGE =
  "Please sign the Independent Contractor Agreement before accepting jobs. Open your dashboard and tap \"Sign agreement\".";

/** True if the mechanic has signed the current agreement version. */
export async function hasSignedAgreement(mechanicId: string): Promise<boolean> {
  const rows = await sql<{ n: number }>(
    "select count(*)::int as n from contractor_agreement_signatures where mechanic_id = $1 and agreement_version = $2",
    [mechanicId, AGREEMENT_VERSION],
  );
  return (rows[0]?.n ?? 0) > 0;
}

export type SignatureRow = { signed_name: string; signed_at: string; agreement_version: string };

export async function currentSignature(mechanicId: string): Promise<SignatureRow | null> {
  const rows = await sql<SignatureRow>(
    "select signed_name, signed_at, agreement_version from contractor_agreement_signatures where mechanic_id = $1 and agreement_version = $2 limit 1",
    [mechanicId, AGREEMENT_VERSION],
  );
  return rows[0] ?? null;
}

export async function recordSignature(mechanicId: string, name: string, ip: string, userAgent: string): Promise<void> {
  await sql(
    "insert into contractor_agreement_signatures (mechanic_id, agreement_version, signed_name, ip_address, user_agent) values ($1, $2, $3, $4, $5) " +
      "on conflict (mechanic_id, agreement_version) do nothing",
    [mechanicId, AGREEMENT_VERSION, name, ip.slice(0, 100), userAgent.slice(0, 300)],
  );
}

export function siteOrigin(request: Request): string {
  const env = process.env.SITE_URL?.trim();
  if (env) return env.replace(/\/$/, "");
  const h = request.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  if (host && !host.startsWith("localhost") && !host.startsWith("127.")) return proto + "://" + host;
  return "https://zippy-mechanics-z0kv.onrender.com";
}

/**
 * Email sending. The app has no mail provider configured today. If RESEND_API_KEY is set later,
 * mail is sent through Resend's HTTP API; otherwise the attempt is logged as "not_configured".
 */
export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

async function sendEmail(to: string, subject: string, text: string): Promise<{ status: "sent" | "not_configured" | "failed"; detail: string }> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return { status: "not_configured", detail: "No email provider configured (RESEND_API_KEY not set)." };
  const from = process.env.EMAIL_FROM?.trim() || "Zippy Mobile Mechanic <beth.t@example.com>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: "Bearer " + key, "content-type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!res.ok) return { status: "failed", detail: "Email provider returned " + res.status };
    return { status: "sent", detail: "" };
  } catch (error) {
    return { status: "failed", detail: error instanceof Error ? error.message.slice(0, 200) : "send failed" };
  }
}

/** Send (or log) the contractor agreement email after approval or on "Resend agreement". Never throws. */
export async function sendAgreementEmail(mechanicId: string, origin: string, reason: "approved" | "resend"): Promise<{ status: string; detail: string }> {
  try {
    const rows = await sql<{ email: string; name: string }>(
      "select u.email, coalesce(nullif(p.display_name, ''), u.name) as name from users u left join mechanic_profiles p on p.user_id = u.id where u.id = $1",
      [mechanicId],
    );
    const to = rows[0]?.email ?? "";
    if (!to) return { status: "failed", detail: "No email address on file." };
    const first = (rows[0]?.name ?? "").split(" ")[0] || "there";
    const subject = reason === "resend"
      ? "Your Zippy Mobile Mechanic Independent Contractor Agreement"
      : "You're approved! Please sign your Zippy contractor agreement";
    const text = [
      "Hi " + first + ",",
      "",
      reason === "resend"
        ? "Here is your Zippy Mobile Mechanic Independent Contractor Agreement to review and sign."
        : "Welcome to Zippy Mobile Mechanic! Your contractor application has been approved.",
      "",
      "Please review and sign your Independent Contractor Agreement in the app:",
      origin + AGREEMENT_SIGN_PATH,
      "",
      "You can read the agreement any time here:",
      origin + "/contractor-agreement",
      "",
      "You can accept jobs once the agreement is signed.",
      "",
      "Questions? Email zippymechanicsupport@gmail.com.",
      "",
      "Thank you,",
      "Zippy Mobile Mechanic",
      "",
      "----------------------------------------",
      "",
      agreementPlainText(),
    ].join("\n");
    const result = await sendEmail(to, subject, text);
    await sql(
      "insert into contractor_agreement_emails (mechanic_id, to_email, agreement_version, reason, status, detail) values ($1, $2, $3, $4, $5, $6)",
      [mechanicId, to, AGREEMENT_VERSION, reason, result.status, result.detail],
    );
    return result;
  } catch (error) {
    console.error("agreement email failed", error);
    return { status: "failed", detail: "Could not record the agreement email." };
  }
}

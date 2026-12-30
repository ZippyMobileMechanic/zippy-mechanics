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
 * Email sending through Gmail SMTP (smtp.gmail.com, port 465, secure) with an app password.
 * Enabled when GMAIL_USER and GMAIL_APP_PASSWORD are set; otherwise the attempt is logged as "not_configured".
 * GMAIL_SMTP_MOCK=1 (local testing only) captures messages in memory instead of connecting to Gmail.
 */
const GMAIL_FROM = "Zippy Mobile Mechanic <zippymechanicsupport@gmail.com>";

function gmailConfig(): { user: string; pass: string } | null {
  const user = process.env.GMAIL_USER?.trim() ?? "";
  // Google shows app passwords in groups of four separated by spaces.
  const pass = (process.env.GMAIL_APP_PASSWORD ?? "").replace(/\s+/g, "");
  return user && pass ? { user, pass } : null;
}

function smtpMock(): boolean {
  // Never on Render (Render sets RENDER=true), even though next start runs with NODE_ENV=production locally too.
  return process.env.GMAIL_SMTP_MOCK === "1" && !process.env.RENDER;
}

export function emailConfigured(): boolean {
  return smtpMock() || gmailConfig() !== null;
}

type SentMail = { from: string; to: string; subject: string; text: string };
const mockOutbox: SentMail[] = [];
/** Messages captured by the local mock transport. */
export function mockedEmails(): SentMail[] {
  return mockOutbox;
}

// Gmail closes connections when several are opened at the same moment (421 Temporary System Problem),
// so emails go out one at a time, and a temporary Gmail error is retried a few times.
let mailChain: Promise<unknown> = Promise.resolve();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function temporaryMailError(detail: string): boolean {
  return /\b(421|450|451|454)\b|Temporary System Problem|Too many|rate/i.test(detail);
}

export function sendEmail(to: string, subject: string, text: string, html?: string): Promise<{ status: "sent" | "not_configured" | "failed"; detail: string }> {
  const run = mailChain.then(async () => {
    let result = await sendEmailNow(to, subject, text, html);
    for (let attempt = 1; attempt <= 3 && result.status === "failed" && temporaryMailError(result.detail); attempt++) {
      await sleep(attempt * 4000);
      result = await sendEmailNow(to, subject, text, html);
      if (result.status === "sent") result = { status: "sent", detail: "sent after retry " + attempt };
    }
    return result;
  });
  mailChain = run.catch(() => undefined);
  return run;
}

async function sendEmailNow(to: string, subject: string, text: string, html?: string): Promise<{ status: "sent" | "not_configured" | "failed"; detail: string }> {
  const cfg = gmailConfig();
  const mock = smtpMock();
  if (!mock && !cfg) return { status: "not_configured", detail: "Email not configured (GMAIL_USER and GMAIL_APP_PASSWORD not set)." };
  let transport: { sendMail: (m: Record<string, unknown>) => Promise<{ message?: unknown }>; close?: () => void } | null = null;
  try {
    const nodemailer = (await import("nodemailer")).default;
    transport = mock
      ? nodemailer.createTransport({ jsonTransport: true })
      : nodemailer.createTransport({
          host: "smtp.gmail.com",
          port: 465,
          secure: true,
          auth: { user: cfg!.user, pass: cfg!.pass },
        });
    const info = await transport!.sendMail({ from: GMAIL_FROM, replyTo: "Zippy Mobile Mechanic <zippymechanicsupport@gmail.com>", to, subject, text, ...(html ? { html } : {}) });
    if (mock) {
      const m = JSON.parse(String(info.message)) as { from: { address: string; name: string }; to: { address: string }[]; subject: string; text: string };
      mockOutbox.push({ from: m.from.name + " <" + m.from.address + ">", to: m.to.map((t) => t.address).join(","), subject: m.subject, text: m.text });
      return { status: "sent", detail: "mock" };
    }
    return { status: "sent", detail: "" };
  } catch (error) {
    // Never include credentials in the stored or logged error.
    let detail = error instanceof Error ? error.message : "send failed";
    if (cfg?.pass) detail = detail.split(cfg.pass).join("[hidden]");
    const code = (error as { code?: string } | null)?.code;
    const responseCode = (error as { responseCode?: number } | null)?.responseCode;
    return { status: "failed", detail: ((code ? code + ": " : "") + (responseCode ? responseCode + " " : "") + detail).slice(0, 200) };
  } finally {
    try {
      transport?.close?.();
    } catch {
      // ignore
    }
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
    // Log only the message, with the app password removed if it ever appears.
    const pass = gmailConfig()?.pass;
    let msg = error instanceof Error ? error.message : "unknown error";
    if (pass) msg = msg.split(pass).join("[hidden]");
    console.error("agreement email failed:", msg);
    return { status: "failed", detail: "Could not record the agreement email." };
  }
}

/** Fixed recipient and content: the caller cannot choose who receives this test. */
export async function sendTestEmail(): Promise<{ status: "sent" | "not_configured" | "failed"; detail: string }> {
  return sendEmail(
    "zippymechanicsupport@gmail.com",
    "Zippy Mobile Mechanic test email",
    "This is a test email from the Zippy Mobile Mechanic website. If you received it, the website can send email through Gmail.",
  );
}

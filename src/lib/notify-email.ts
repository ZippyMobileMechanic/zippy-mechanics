import { sendEmail } from "./agreement";
import { SERVICE_BY_ID, type ServiceId } from "./catalog";
import { sql } from "./db";
import { requesterJobPath } from "./routes";

/**
 * Site notification emails (welcome, booking confirmation, payment received, owner alerts,
 * mechanic assignment, password reset). Every send is fire-and-forget: callers never await it,
 * and a mail failure is only logged (without secrets), so sign-ups, bookings and payments never wait on email.
 */

export const SUPPORT_INBOX = "zippymechanicsupport@gmail.com";
export const PUBLIC_SITE = "https://www.zippymobilemechanic.com";

type MailResult = { status: "sent" | "not_configured" | "failed"; detail: string };

/** Log label for a recipient: the domain only for customers, the full address for the support inbox. */
function recipientLabel(to: string): string {
  if (to.toLowerCase() === SUPPORT_INBOX) return SUPPORT_INBOX;
  const at = to.lastIndexOf("@");
  return at >= 0 ? "***@" + to.slice(at + 1) : "***";
}

function usableEmail(email: string | null | undefined): string {
  const value = (email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "";
  if (value.endsWith("@guest.zippy.local") || value.endsWith(".invalid")) return "";
  return value;
}

function shortError(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 160) : "error";
}

/** Send one email in the background and log the result. Never throws and never blocks the caller. */
export function queueEmail(kind: string, to: string, subject: string, text: string, html: string): void {
  const address = usableEmail(to);
  if (!address) {
    console.info("email " + kind + ": skipped (no email address on file)");
    return;
  }
  const done = (result: MailResult) => {
    const line = "email " + kind + " to " + recipientLabel(address) + ": " + result.status + (result.detail ? " (" + result.detail + ")" : "");
    if (result.status === "sent") console.info(line);
    else console.error(line);
  };
  try {
    void sendEmail(address, subject, text, html).then(done, (error: unknown) => {
      done({ status: "failed", detail: shortError(error) });
    });
  } catch (error) {
    done({ status: "failed", detail: shortError(error) });
  }
}

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function money(cents: number): string {
  return (Math.max(0, Math.round(Number(cents) || 0)) / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

type Row = [label: string, value: string];

/** Simple black and gold HTML email with a plain-text version. */
export function renderEmail(input: { heading: string; greeting?: string; paragraphs: string[]; rows?: Row[]; button?: { label: string; url: string }; after?: string[] }): { html: string; text: string } {
  const rows = input.rows ?? [];
  const after = input.after ?? [];
  const html = [
    '<!doctype html><html><body style="margin:0;padding:0;background:#0a0a0a;">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:24px 12px;"><tr><td align="center">',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#141414;border:1px solid #d4af37;border-radius:10px;font-family:Arial,Helvetica,sans-serif;">',
    '<tr><td style="padding:20px 24px;border-bottom:2px solid #d4af37;color:#d4af37;font-size:22px;font-weight:bold;">Zippy Mobile Mechanic<sup style="font-size:11px;">™</sup></td></tr>',
    '<tr><td style="padding:22px 24px;color:#f2f2f2;font-size:15px;line-height:1.5;">',
    '<h1 style="margin:0 0 14px;color:#f5d76e;font-size:20px;">' + esc(input.heading) + "</h1>",
    input.greeting ? '<p style="margin:0 0 12px;">' + esc(input.greeting) + "</p>" : "",
    ...input.paragraphs.map((p) => '<p style="margin:0 0 12px;">' + esc(p) + "</p>"),
    rows.length
      ? '<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:6px 0 14px;border-top:1px solid #3a3320;">' +
        rows.map(([label, value]) =>
          '<tr><td style="padding:7px 8px 7px 0;color:#d4af37;vertical-align:top;white-space:nowrap;">' + esc(label) + '</td><td style="padding:7px 0;color:#f2f2f2;">' + esc(value) + "</td></tr>",
        ).join("") +
        "</table>"
      : "",
    input.button
      ? '<p style="margin:16px 0;"><a href="' + esc(input.button.url) + '" style="display:inline-block;background:#d4af37;color:#0a0a0a;text-decoration:none;font-weight:bold;padding:11px 18px;border-radius:6px;">' + esc(input.button.label) + "</a></p>" +
        '<p style="margin:0 0 12px;font-size:12px;color:#cfcfcf;">Or open: <a href="' + esc(input.button.url) + '" style="color:#f5d76e;">' + esc(input.button.url) + "</a></p>"
      : "",
    ...after.map((p) => '<p style="margin:0 0 12px;">' + esc(p) + "</p>"),
    "</td></tr>",
    '<tr><td style="padding:14px 24px;border-top:1px solid #3a3320;color:#cfcfcf;font-size:12px;line-height:1.5;">Questions? Email <a href="mailto:' + SUPPORT_INBOX + '" style="color:#f5d76e;">' + SUPPORT_INBOX + "</a>.<br>Zippy Mobile Mechanic™ · Illinois</td></tr>",
    "</table></td></tr></table></body></html>",
  ].join("");
  const text = [
    "Zippy Mobile Mechanic™",
    "",
    input.heading,
    "",
    ...(input.greeting ? [input.greeting, ""] : []),
    ...input.paragraphs.flatMap((p) => [p, ""]),
    ...rows.map(([label, value]) => label + ": " + value),
    ...(rows.length ? [""] : []),
    ...(input.button ? [input.button.label + ": " + input.button.url, ""] : []),
    ...after.flatMap((p) => [p, ""]),
    "Questions? Email " + SUPPORT_INBOX + ".",
  ].join("\n");
  return { html, text };
}

function firstName(name: string | null | undefined): string {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return first || "there";
}

export function jobNumber(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

// ---------------------------------------------------------------- welcome

export type WelcomeKind = "customer" | "scanner" | "mechanic" | "dealership" | "fleet" | "insurer";

const WELCOME: Record<WelcomeKind, { subject: string; next: string; button: { label: string; path: string } }> = {
  customer: {
    subject: "Welcome to Zippy Mobile Mechanic™",
    next: "Next step: book a visit and a mechanic comes to your car. Not sure what's wrong? Choose \"Schedule diagnostic first\" so we find the problem before replacing any part.",
    button: { label: "Book a mechanic", path: "/customer/book" },
  },
  scanner: {
    subject: "Welcome to Zippy Mobile Mechanic™ – your free car scan",
    next: "Next step: open the free scanner to read your check engine light and see what the codes mean. If you need a repair, you can book a mechanic from there.",
    button: { label: "Scan my car", path: "/scanner" },
  },
  mechanic: {
    subject: "Welcome to Zippy Mobile Mechanic™ – finish your mechanic application",
    next: "Next step: finish your profile, complete the skills test, and submit your application. Zippy reviews every application, and once you are approved you sign the contractor agreement before accepting jobs.",
    button: { label: "Finish my application", path: "/mechanic/onboarding" },
  },
  dealership: {
    subject: "Welcome to Zippy Mobile Mechanic™ for dealerships",
    next: "Next step: request one-time service for vehicles on your lot, or ask about full-time mechanic staffing.",
    button: { label: "Request service", path: "/dealership/request" },
  },
  fleet: {
    subject: "Welcome to Zippy Mobile Mechanic™ for fleets",
    next: "Next step: add your vehicles, then request service for one or more of them.",
    button: { label: "Open my fleet", path: "/fleet" },
  },
  insurer: {
    subject: "Welcome to Zippy Mobile Mechanic™ for insurance companies",
    next: "Next step: request a claim photo inspection for a vehicle.",
    button: { label: "Request an inspection", path: "/insurer/request" },
  },
};

export function sendWelcomeEmail(input: { email: string; name: string; kind: WelcomeKind }): void {
  try {
    const w = WELCOME[input.kind] ?? WELCOME.customer;
    const mail = renderEmail({
      heading: "Welcome, " + firstName(input.name) + "!",
      paragraphs: ["Thanks for creating your Zippy Mobile Mechanic™ account.", w.next],
      button: { label: w.button.label, url: PUBLIC_SITE + w.button.path },
      after: ["Customers always pay Zippy first, before any work starts."],
    });
    queueEmail("welcome-" + input.kind, input.email, w.subject, mail.text, mail.html);
  } catch (error) {
    console.error("email welcome: could not prepare (" + shortError(error) + ")");
  }
}

// ---------------------------------------------------------------- jobs

type JobMailRow = {
  id: string;
  customer_id: string;
  mechanic_id: string | null;
  status: string;
  service_type: string;
  problem: string;
  vehicle_year: number;
  vehicle_make: string;
  vehicle_model: string;
  location_label: string;
  scheduled_at: string;
  quote_labor_cents: number;
  quote_travel_cents: number;
  quote_total_cents: number;
  payment_status: string;
  requester_kind: string;
  fleet_batch_id: string | null;
  is_emergency: boolean;
  is_inspection: boolean;
  is_key_programming: boolean;
  is_towing: boolean;
  is_in_person_quote: boolean;
  roadside_type: string | null;
  key_contact_name: string;
  key_contact_email: string;
  claim_number: string;
  reward_kind: string;
  dealership_name: string;
  fleet_company_name: string;
  insurer_company_name: string;
  customer_name: string;
  customer_email: string;
};

const JOB_MAIL_SELECT =
  "select j.id, j.customer_id, j.mechanic_id, j.status, j.service_type, j.problem, j.vehicle_year, j.vehicle_make, j.vehicle_model, " +
  "j.location_label, j.scheduled_at, j.quote_labor_cents, j.quote_travel_cents, j.quote_total_cents, j.payment_status, " +
  "j.requester_kind, j.fleet_batch_id, j.is_emergency, j.is_inspection, j.is_key_programming, j.is_towing, j.is_in_person_quote, " +
  "j.roadside_type, j.key_contact_name, j.key_contact_email, j.claim_number, j.reward_kind, " +
  "j.dealership_name, j.fleet_company_name, j.insurer_company_name, " +
  "u.name as customer_name, u.email as customer_email " +
  "from jobs j join users u on u.id = j.customer_id ";

async function loadJobs(ids: string[]): Promise<JobMailRow[]> {
  const valid = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (valid.length === 0) return [];
  return sql<JobMailRow>(JOB_MAIL_SELECT + "where j.id = any($1::uuid[]) order by j.created_at asc", [valid]);
}

const ROADSIDE_LABEL: Record<string, string> = {
  spare_tire: "Spare tire change",
  jump_start: "Jump start",
  battery: "Battery replacement",
  gas: "5-gallon gas delivery",
};

function isDiagnosticFirst(job: JobMailRow): boolean {
  return (job.problem ?? "").startsWith("Diagnostic first.");
}

function requestKind(job: JobMailRow): string {
  if (job.is_emergency) return "Emergency roadside request";
  if (job.is_inspection) return "Claim photo inspection request";
  if (job.is_key_programming || job.service_type === "key_programming") return "Key Programming quote request";
  if (job.is_towing || job.service_type === "towing") return "Towing quote request";
  if (job.requester_kind === "dealership") return "Dealership service request";
  if (job.requester_kind === "fleet") return "Fleet service request";
  if (isDiagnosticFirst(job)) return "Diagnostic first booking";
  return "Booking";
}

function serviceLabel(job: JobMailRow): string {
  if (job.is_emergency) return "Roadside: " + (ROADSIDE_LABEL[job.roadside_type ?? ""] ?? "Emergency roadside");
  if (job.is_inspection) return "Claim photo inspection" + (job.claim_number ? " (claim " + job.claim_number + ")" : "");
  if (isDiagnosticFirst(job)) return "Diagnostic first (repair quoted after diagnosis)";
  return SERVICE_BY_ID[job.service_type as ServiceId]?.label ?? job.service_type;
}

function isSpecialty(job: JobMailRow): boolean {
  return Boolean(job.is_key_programming || job.is_towing || job.service_type === "key_programming" || job.service_type === "towing");
}

function priceRows(job: JobMailRow): Row[] {
  if (isSpecialty(job)) return [["Price", "Quote on request. Zippy will send you a quote."]];
  if (job.is_in_person_quote) return [["Price", "Quote in person. The mechanic sends the final price for your approval after seeing the vehicle."]];
  if (job.reward_kind) return [["Labor", "Covered by Zippy Rewards ($0 due)"]];
  const rows: Row[] = [["Labor", money(job.quote_labor_cents)]];
  if (Number(job.quote_travel_cents) > 0) rows.push(["Travel", money(job.quote_travel_cents)]);
  if (!job.is_inspection) rows.push(["Parts", "Parts quoted after diagnosis"]);
  rows.push(["Total due to Zippy now", money(job.quote_total_cents)]);
  return rows;
}

function whenText(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " CT";
}

function vehicleText(job: JobMailRow): string {
  return [job.vehicle_year, job.vehicle_make, job.vehicle_model].filter(Boolean).join(" ");
}

function requesterLink(job: JobMailRow, batchSize: number): { label: string; url: string } {
  const unpaid = job.payment_status === "unpaid" || job.payment_status === "stripe_requires_payment";
  if (!unpaid) return { label: "View your job", url: PUBLIC_SITE + requesterJobPath(job.requester_kind, job.id) };
  if (batchSize > 1 && job.fleet_batch_id && (job.requester_kind === "dealership" || job.requester_kind === "fleet")) {
    return { label: "View and pay for this request", url: PUBLIC_SITE + "/" + job.requester_kind + "/pay/" + job.fleet_batch_id };
  }
  return { label: "View and pay for your job", url: PUBLIC_SITE + "/pay/" + job.id };
}

function requesterEmail(job: JobMailRow): string {
  if (job.is_key_programming || job.is_towing) {
    const contact = usableEmail(job.key_contact_email);
    if (contact) return contact;
  }
  return usableEmail(job.customer_email);
}

function requesterName(job: JobMailRow): string {
  return firstName(((job.is_key_programming || job.is_towing) && job.key_contact_name) || job.customer_name);
}

/** Confirmation to the requester plus the owner alert, for one job or a batch of jobs. */
export function notifyRequestSubmitted(jobIds: string[]): void {
  void (async () => {
    const jobs = await loadJobs(jobIds);
    if (jobs.length === 0) return;
    const first = jobs[0];
    const kind = requestKind(first);
    const unassigned = jobs.some((j) => !j.mechanic_id);

    const rows: Row[] = [];
    if (jobs.length === 1) {
      rows.push(["Job number", jobNumber(first.id)]);
      rows.push(["Service", serviceLabel(first)]);
      rows.push(["Vehicle", vehicleText(first)]);
      rows.push(["Location", first.location_label]);
      if (!first.is_emergency && !isSpecialty(first)) rows.push([first.is_inspection ? "Due" : "Scheduled", whenText(first.scheduled_at)]);
      rows.push(...priceRows(first));
    } else {
      rows.push(["Request number", jobNumber(first.fleet_batch_id ?? first.id)]);
      rows.push(["Location", first.location_label]);
      rows.push(["Scheduled", whenText(first.scheduled_at)]);
      for (const j of jobs) rows.push(["Job " + jobNumber(j.id), vehicleText(j) + " – " + serviceLabel(j) + " – Labor " + money(j.quote_labor_cents)]);
      rows.push(["Parts", "Parts quoted after diagnosis"]);
      rows.push(["Total due to Zippy now", money(jobs.reduce((s, j) => s + Number(j.quote_total_cents), 0))]);
    }
    rows.push(["Mechanic", unassigned ? "A mechanic is being assigned shortly" : "A mechanic is lined up for your request"]);

    const after = isSpecialty(first)
      ? ["Zippy will send you a quote. Customers pay Zippy before any work starts."]
      : first.reward_kind
        ? ["This visit is covered by your Zippy Rewards points."]
        : ["Customers pay Zippy first. Please pay Zippy before the visit so your mechanic can get started. The mechanic never collects payment."];
    const mail = renderEmail({
      heading: kind + " received",
      greeting: "Hi " + requesterName(first) + ",",
      paragraphs: ["Thanks! Zippy Mobile Mechanic™ received your " + kind.toLowerCase() + ".", ...(unassigned ? ["A mechanic is being assigned shortly."] : [])],
      rows,
      button: requesterLink(first, jobs.length),
      after,
    });
    queueEmail("request-confirmation", requesterEmail(first), "Zippy Mobile Mechanic™: " + kind.toLowerCase() + " received (job " + jobNumber(first.id) + ")", mail.text, mail.html);

    ownerAlertForJobs(jobs, kind, unassigned);
  })().catch((error: unknown) => {
    console.error("email request-confirmation: could not prepare (" + shortError(error) + ")");
  });
}

function ownerAlertForJobs(jobs: JobMailRow[], kind: string, unassigned: boolean): void {
  const first = jobs[0];
  const who = first.dealership_name || first.fleet_company_name || first.insurer_company_name || ((first.is_key_programming || first.is_towing) && first.key_contact_name) || first.customer_name;
  const rows: Row[] = [
    ["Type", kind],
    ["From", who + " (" + first.requester_kind + ")"],
    ["Location", first.location_label],
  ];
  for (const j of jobs) rows.push(["Job " + jobNumber(j.id), vehicleText(j) + " – " + serviceLabel(j)]);
  rows.push(["Mechanic", unassigned ? "Not assigned yet" : "Assigned"]);
  const mail = renderEmail({
    heading: "New " + kind.toLowerCase(),
    paragraphs: [unassigned ? "A new request came in and needs a mechanic assigned." : "A new request came in."],
    rows,
    button: { label: "Open the owner desk", url: PUBLIC_SITE + "/admin" },
  });
  queueEmail("owner-new-request", SUPPORT_INBOX, "New " + kind.toLowerCase() + " – job " + jobNumber(first.id), mail.text, mail.html);
}

/** Owner alert and requester confirmation for a dealership full-time staffing request. */
export function notifyHireRequestSubmitted(hireId: string): void {
  void (async () => {
    const rows = await sql<{ id: string; dealership_name: string; location: string; contact_name: string; contact_email: string; mechanics_needed: number; schedule: string; account_email: string }>(
      "select h.id, h.dealership_name, h.location, h.contact_name, h.contact_email, h.mechanics_needed, h.schedule, u.email as account_email " +
        "from dealership_hire_requests h join users u on u.id = h.dealership_id where h.id = $1",
      [hireId],
    );
    const h = rows[0];
    if (!h) return;
    const details: Row[] = [
      ["Request number", jobNumber(h.id)],
      ["Dealership", h.dealership_name],
      ["Location", h.location],
      ["Technicians needed", String(h.mechanics_needed)],
      ["Schedule", h.schedule],
    ];
    const to = usableEmail(h.contact_email) || usableEmail(h.account_email);
    const mail = renderEmail({
      heading: "Staffing request received",
      greeting: "Hi " + firstName(h.contact_name) + ",",
      paragraphs: ["Thanks! Zippy Mobile Mechanic™ received your full-time mechanic staffing request. Zippy will contact you about the next steps."],
      rows: details,
      button: { label: "View dealership staffing", url: PUBLIC_SITE + "/dealership/hire" },
    });
    queueEmail("request-confirmation-staffing", to, "Zippy Mobile Mechanic™: staffing request received", mail.text, mail.html);
    const owner = renderEmail({
      heading: "New dealership staffing request",
      paragraphs: ["A dealership sent a full-time mechanic staffing request."],
      rows: details,
      button: { label: "Open the owner desk", url: PUBLIC_SITE + "/admin" },
    });
    queueEmail("owner-new-request", SUPPORT_INBOX, "New dealership staffing request – " + h.dealership_name, owner.text, owner.html);
  })().catch((error: unknown) => {
    console.error("email staffing: could not prepare (" + shortError(error) + ")");
  });
}

/** Owner alert for a new mechanic application (mechanic submitted for review, dealership tech, key programming tech, tow partner). */
export function notifyOwnerMechanicApplication(input: { kind: string; name: string; area?: string }): void {
  try {
    const mail = renderEmail({
      heading: "New mechanic application",
      paragraphs: ["A new " + input.kind + " is waiting for review."],
      rows: [["Applicant", input.name], ["Type", input.kind], ...(input.area ? [["Area", input.area] as Row] : [])],
      button: { label: "Open the owner desk", url: PUBLIC_SITE + "/admin" },
    });
    queueEmail("owner-mechanic-application", SUPPORT_INBOX, "New mechanic application – " + input.name, mail.text, mail.html);
  } catch (error) {
    console.error("email owner-mechanic-application: could not prepare (" + shortError(error) + ")");
  }
}

// ---------------------------------------------------------------- payment received

/** Payment received confirmation to the payer. Call only when this call actually marked the payment paid. */
export function notifyPaymentReceived(jobIds: string[], method: string, options: { parts?: boolean } = {}): void {
  void (async () => {
    const jobs = await loadJobs(jobIds);
    if (jobs.length === 0) return;
    const first = jobs[0];
    const rows: Row[] = [];
    for (const j of jobs) rows.push(["Job " + jobNumber(j.id), serviceLabel(j) + " – " + vehicleText(j)]);
    rows.push(["Payment method", method]);
    if (!options.parts) rows.push(["Amount", money(jobs.reduce((s, j) => s + Number(j.quote_total_cents), 0))]);
    const unassigned = jobs.some((j) => !j.mechanic_id);
    const mail = renderEmail({
      heading: options.parts ? "Parts payment received" : "Payment received",
      greeting: "Hi " + requesterName(first) + ",",
      paragraphs: [
        options.parts
          ? "Thank you! Zippy Mobile Mechanic™ received your parts payment. Zippy buys the parts."
          : "Thank you! Zippy Mobile Mechanic™ received your payment.",
        ...(unassigned && !options.parts ? ["A mechanic is being assigned shortly."] : []),
      ],
      rows,
      button: { label: "View your job", url: PUBLIC_SITE + requesterJobPath(first.requester_kind, first.id) },
    });
    queueEmail(options.parts ? "parts-payment-received" : "payment-received", requesterEmail(first), "Zippy Mobile Mechanic™: " + (options.parts ? "parts payment received" : "payment received") + " (job " + jobNumber(first.id) + ")", mail.text, mail.html);
  })().catch((error: unknown) => {
    console.error("email payment-received: could not prepare (" + shortError(error) + ")");
  });
}

// ---------------------------------------------------------------- mechanic assignment

/** Alert a mechanic that a job is assigned to them. */
export function notifyMechanicAssigned(jobId: string, mechanicId: string): void {
  void (async () => {
    const jobs = await loadJobs([jobId]);
    const job = jobs[0];
    if (!job || job.mechanic_id !== mechanicId) return;
    const mech = await sql<{ email: string; name: string }>("select email, name from users where id = $1", [mechanicId]);
    if (!mech[0]) return;
    const mail = renderEmail({
      heading: "A job is assigned to you",
      greeting: "Hi " + firstName(mech[0].name) + ",",
      paragraphs: ["Zippy Mobile Mechanic™ assigned a job to you. Open it to see the details."],
      rows: [
        ["Job number", jobNumber(job.id)],
        ["Service", serviceLabel(job)],
        ["Vehicle", vehicleText(job)],
        ["Location", job.location_label],
        ["Scheduled", whenText(job.scheduled_at)],
      ],
      button: { label: "Open the job", url: PUBLIC_SITE + "/mechanic/jobs/" + job.id },
      after: ["Customers pay Zippy before work starts. You never pay for parts."],
    });
    queueEmail("mechanic-assigned", mech[0].email, "Zippy Mobile Mechanic™: job " + jobNumber(job.id) + " assigned to you", mail.text, mail.html);
  })().catch((error: unknown) => {
    console.error("email mechanic-assigned: could not prepare (" + shortError(error) + ")");
  });
}

// ---------------------------------------------------------------- password reset

export function sendPasswordResetEmail(input: { email: string; name: string; token: string }): void {
  try {
    const url = PUBLIC_SITE + "/reset-password?token=" + encodeURIComponent(input.token);
    const mail = renderEmail({
      heading: "Reset your password",
      greeting: "Hi " + firstName(input.name) + ",",
      paragraphs: ["We received a request to reset your Zippy Mobile Mechanic™ password. This link works once and expires in 1 hour."],
      button: { label: "Choose a new password", url },
      after: ["If you did not ask for this, you can ignore this email. Your password will not change."],
    });
    queueEmail("password-reset", input.email, "Zippy Mobile Mechanic™: reset your password", mail.text, mail.html);
  } catch (error) {
    console.error("email password-reset: could not prepare (" + shortError(error) + ")");
  }
}

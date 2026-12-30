import { isDeskResponse, requireDesk } from "@/lib/staff";
import { sql } from "@/lib/db";
import { isOwnerMechanic } from "@/lib/owner-mechanic";
import { notifyUser } from "@/lib/push";
import { reapplyMechanicSplits } from "@/lib/split";
import { sendAgreementEmail, siteOrigin } from "@/lib/agreement";
import { AGREEMENT_SIGN_PATH } from "@/lib/agreement-copy";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const peek = (await request.clone().json().catch(() => null)) as { action?: string } | null;
  // Changing a mechanic's payout percent is an owner-only payout setting.
  const user = await requireDesk(peek?.action === "set_payout" ? "finance" : "mechanics");
  if (isDeskResponse(user)) return user;
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  const action = body?.action;
  if (/^[0-9a-f-]{36}$/i.test(id) && await isOwnerMechanic(id)) {
    return Response.json({ error: "The owner's mechanic profile is approved and does not use contractor settings." }, { status: 400 });
  }


  if (action === "screen_clear" || action === "screen_review") {
    const status = action === "screen_clear" ? "clear" : "review";
    await sql(
      "update mechanic_profiles set background_check_status = $2, updated_at = now() where user_id = $1",
      [id, status],
    );
    await notifyUser(
      id,
      "Background check update",
      status === "clear" ? "Your screening came back clear." : "Your screening needs a closer review.",
      "/mechanic",
    );
    return Response.json({ ok: true });
  }

  if (action === "set_payout") {
    const pct = Number((body as { payoutPercent?: unknown } | null)?.payoutPercent);
    if (!Number.isInteger(pct) || pct < 0 || pct > 100) {
      return Response.json({ error: "Enter a payout percent from 0 to 100." }, { status: 400 });
    }
    const rows = await sql<{ user_id: string }>(
      "update mechanic_profiles set payout_percent = $2, payout_percent_override = true, updated_at = now() where user_id = $1 returning user_id",
      [id, pct],
    );
    if (!rows[0]) return Response.json({ error: "Mechanic not found." }, { status: 404 });
    const updatedJobs = await reapplyMechanicSplits(id);
    return Response.json({ ok: true, payoutPercent: pct, updatedJobs });
  }

  if (action === "approve") {
    const passed = await sql<{ passed: boolean | null }>(
      "select bool_or(passed) as passed from mechanic_test_attempts where mechanic_id = $1 and submitted_at is not null",
      [id],
    );
    const specialty = await sql<{ specialty: boolean }>(
      "select (is_key_programming_tech or is_tow_partner) as specialty from mechanic_profiles where user_id = $1",
      [id],
    );
    // Key programming techs and tow / transport partners do not take the ASE-style skills test.
    if (!passed[0]?.passed && !specialty[0]?.specialty) {
      return Response.json({ error: "This applicant has not passed the ASE-style skills test (80% or higher) yet." }, { status: 400 });
    }
    const rows = await sql<{ background_check_status: string }>(
      "select background_check_status from mechanic_profiles where user_id = $1",
      [id],
    );
    if (rows[0]?.background_check_status !== "clear") {
      return Response.json({ error: "Approve only after the background check is clear." }, { status: 400 });
    }
    await sql("update mechanic_profiles set status = 'approved', updated_at = now() where user_id = $1", [id]);
    await notifyUser(id, "You're approved", "Zippy Mechanics approved your contractor application. Please sign your Independent Contractor Agreement to start accepting jobs.", AGREEMENT_SIGN_PATH);
    const email = await sendAgreementEmail(id, siteOrigin(request), "approved");
    return Response.json({ ok: true, agreementEmail: email });
  }
  if (action === "reject") {
    await sql(
      `update mechanic_profiles
       set status = 'rejected', updated_at = now()
       where user_id = $1`,
      [id],
    );
    await notifyUser(id, "Application update", "Zippy Mechanics could not approve this application.", "/mechanic/onboarding");
    return Response.json({ ok: true });
  }
  return Response.json({ error: "Unknown action." }, { status: 400 });
}

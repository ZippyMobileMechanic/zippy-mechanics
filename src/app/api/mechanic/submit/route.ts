import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { notifyOwnerMechanicApplication } from "@/lib/notify-email";

export async function POST() {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const rows = await sql<{
    status: string;
    contractor_ack: boolean;
    city: string;
    skills: string[];
    w9_status: string;
    vehicle: string;
    tools: string;
    background_consent_at: string | null;
    background_check_status: string;
  }>(
    `select status, contractor_ack, city, skills, w9_status, vehicle, tools,
            background_consent_at, background_check_status
     from mechanic_profiles where user_id = $1`,
    [user.id],
  );
  const profile = rows[0];
  if (!profile) return Response.json({ error: "Finish your profile first." }, { status: 400 });
  if (profile.status === "approved") return Response.json({ ok: true, status: "approved" });
  if (!profile.contractor_ack) {
    return Response.json({ error: "Confirm that you are signing up as an independent contractor." }, { status: 400 });
  }
  if (!profile.city || !Array.isArray(profile.skills) || profile.skills.length === 0 || !profile.vehicle || !profile.tools) {
    return Response.json({ error: "Add your service area, skills, tools, and vehicle." }, { status: 400 });
  }
  if (profile.w9_status !== "submitted_mock") {
    return Response.json({ error: "Complete the mock W-9 placeholder. Do not enter a real SSN." }, { status: 400 });
  }
  const wasPending = profile.status === "pending";
  if (!profile.background_consent_at || profile.background_check_status === "not_started") {
    return Response.json({ error: "Consent to the background check before submitting." }, { status: 400 });
  }
  await sql(
    `update mechanic_profiles
     set status = 'pending', updated_at = now()
     where user_id = $1`,
    [user.id],
  );
  if (!wasPending) notifyOwnerMechanicApplication({ kind: "mechanic application", name: user.name, area: profile.city });
  return Response.json({ ok: true, status: "pending" });
}

import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { checkrConfigured, startCheckrInvitation } from "@/lib/screening";

export async function GET() {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const rows = await sql<{
    background_check_status: string;
    background_consent_at: string | null;
    background_provider: string;
    background_invitation_url: string;
  }>(
    `select background_check_status, background_consent_at, background_provider, background_invitation_url
     from mechanic_profiles where user_id = $1`,
    [user.id],
  );
  return Response.json({ check: rows[0] ?? null, checkr: checkrConfigured() });
}

export async function POST(request: Request) {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const body = (await request.json().catch(() => null)) as { consent?: boolean } | null;
  if (!body?.consent) {
    return Response.json({ error: "Consent is required before a background check can start." }, { status: 400 });
  }

  if (checkrConfigured()) {
    try {
      const started = await startCheckrInvitation({ email: user.email, name: user.name });
      await sql(
        `update mechanic_profiles set
           background_consent_at = now(),
           background_provider = 'checkr',
           background_reference = $2,
           background_invitation_url = $3,
           background_check_status = 'pending',
           updated_at = now()
         where user_id = $1`,
        [user.id, started.reference, started.invitationUrl],
      );
      return Response.json({ ok: true, provider: "checkr", invitationUrl: started.invitationUrl, status: "pending" });
    } catch (error) {
      return Response.json(
        { error: error instanceof Error ? error.message : "Could not start the background check." },
        { status: 502 },
      );
    }
  }

  await sql(
    `update mechanic_profiles set
       background_consent_at = now(),
       background_provider = 'demo',
       background_reference = $2,
       background_invitation_url = '',
       background_check_status = 'pending',
       updated_at = now()
     where user_id = $1`,
    [user.id, `demo-${user.id}`],
  );
  return Response.json({
    ok: true,
    provider: "demo",
    status: "pending",
    message: "Checkr is not configured. The owner reviews this demo screening before approval.",
  });
}

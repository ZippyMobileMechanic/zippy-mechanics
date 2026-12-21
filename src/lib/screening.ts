export function checkrConfigured(): boolean {
  return Boolean(process.env.CHECKR_API_KEY?.trim());
}

export async function startCheckrInvitation(input: {
  email: string;
  name: string;
}): Promise<{ reference: string; invitationUrl: string }> {
  const key = process.env.CHECKR_API_KEY?.trim();
  if (!key) throw new Error("Checkr is not configured.");
  const auth = Buffer.from(`${key}:`).toString("base64");
  const [firstName, ...rest] = input.name.trim().split(/\s+/);
  const candidateResponse = await fetch("https://api.checkr.com/v1/candidates", {
    method: "POST",
    headers: {
      authorization: `Basic ${auth}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      first_name: firstName || "Mechanic",
      last_name: rest.join(" ") || "Applicant",
      email: input.email,
    }),
  });
  if (!candidateResponse.ok) {
    throw new Error("Checkr could not create the candidate.");
  }
  const candidate = (await candidateResponse.json()) as { id?: string };
  if (!candidate.id) throw new Error("Checkr did not return a candidate.");

  const invitationResponse = await fetch("https://api.checkr.com/v1/invitations", {
    method: "POST",
    headers: {
      authorization: `Basic ${auth}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      candidate_id: candidate.id,
      package: process.env.CHECKR_PACKAGE?.trim() || "tasker_standard",
    }),
  });
  if (!invitationResponse.ok) {
    throw new Error("Checkr could not send the screening invitation.");
  }
  const invitation = (await invitationResponse.json()) as { id?: string; invitation_url?: string };
  return {
    reference: invitation.id || candidate.id,
    invitationUrl: invitation.invitation_url || "",
  };
}

export function mapCheckrStatus(status: string): string {
  if (status === "clear") return "clear";
  if (status === "consider" || status === "suspended") return "review";
  return "pending";
}

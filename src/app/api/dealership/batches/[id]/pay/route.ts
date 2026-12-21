import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addEvent } from "@/lib/jobs";
import { walletRecipient } from "@/lib/payments";
import { notifyUser } from "@/lib/push";

/** Pay every unpaid vehicle job in a dealership one-time request at once with the demo card, Zelle, or Cash App. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["dealership"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Request not found." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { method?: string; cardNumber?: string; payerHandle?: string } | null;
  const method = body?.method === "zelle" || body?.method === "cashapp" ? body.method : "card";

  let status = "mock_authorized";
  let provider = "mock";
  let reference = "";
  let last4 = "";
  let label = "Demo card";
  if (method === "zelle" || method === "cashapp") {
    const handle = String(body?.payerHandle ?? "").trim().slice(0, 80);
    if (method === "zelle" && handle.length < 5) return Response.json({ error: "Enter the Zelle email or phone you paid from." }, { status: 400 });
    const cashTag = handle.replace(/^\$/, "");
    if (method === "cashapp" && !/^[A-Za-z][A-Za-z0-9_]{1,}$/.test(cashTag)) {
      return Response.json({ error: "Enter a Cash App $cashtag, such as $YourName." }, { status: 400 });
    }
    reference = method === "cashapp" ? "$" + cashTag : handle;
    status = method === "zelle" ? "zelle_authorized" : "cashapp_authorized";
    provider = method;
    label = method === "zelle" ? "Zelle" : "Cash App";
  } else {
    const digits = String(body?.cardNumber ?? "").replace(/\D/g, "");
    if (digits.length < 12 || digits.length > 19) return Response.json({ error: "Enter a demo card number. No real card is charged." }, { status: 400 });
    last4 = digits.slice(-4);
  }

  const jobs = await sql<{ id: string; mechanic_id: string | null }>(
    "select id, mechanic_id from jobs where fleet_batch_id = $1 and customer_id = $2 and requester_kind = 'dealership' and status = 'requested' and payment_status = 'unpaid'",
    [id, user.id],
  );
  if (jobs.length === 0) return Response.json({ error: "Nothing in this request is waiting for payment." }, { status: 400 });

  for (const job of jobs) {
    await sql(
      "update jobs set payment_status = $2, payment_provider = $3, payment_reference = $4, card_last4 = $5, updated_at = now() where id = $1",
      [job.id, status, provider, reference, last4],
    );
    const note = method === "card"
      ? "Demo card ending " + last4 + " authorized for this dealership request. Waiting for the mechanic to accept."
      : label + " payment from " + reference + " confirmed for " + walletRecipient(method) + " (dealership request). Waiting for the mechanic to accept.";
    await addEvent(job.id, "requested", note, user.id);
    if (job.mechanic_id) {
      await notifyUser(job.mechanic_id, "New Zippy dealership job", "A paid dealership visit is waiting for you to accept.", "/mechanic/jobs/" + job.id);
    }
  }
  return Response.json({ ok: true, paidJobs: jobs.length });
}

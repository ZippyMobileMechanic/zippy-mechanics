import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getJob } from "@/lib/jobs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await requireUser(["customer", "dealership", "fleet"]);
  if (isResponse(user)) return user;
  const { id } = await context.params;
  const job = await getJob(id);
  if (!job || job.customer_id !== user.id) return Response.json({ error: "Job not found." }, { status: 404 });
  if (job.status !== "completed") return Response.json({ error: "Rate the job after it is completed." }, { status: 400 });
  if (job.review_rating) return Response.json({ error: "You already rated this job." }, { status: 409 });
  if (!job.mechanic_id) return Response.json({ error: "This job has no mechanic." }, { status: 400 });

  const body = (await request.json().catch(() => null)) as { rating?: number; comment?: string } | null;
  const rating = Number(body?.rating);
  const comment = String(body?.comment ?? "").trim().slice(0, 500);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return Response.json({ error: "Choose a rating from 1 to 5." }, { status: 400 });
  }

  await sql(
    "insert into reviews (id, job_id, customer_id, mechanic_id, rating, comment) values ($1, $2, $3, $4, $5, $6)",
    [crypto.randomUUID(), id, user.id, job.mechanic_id, rating, comment],
  );
  await sql(
    `update mechanic_profiles set
       rating_count = rating_count + 1,
       rating_avg = (
         select round(avg(rating)::numeric, 2) from reviews where mechanic_id = $1
       ),
       updated_at = now()
     where user_id = $1`,
    [job.mechanic_id],
  );
  return Response.json({ ok: true });
}

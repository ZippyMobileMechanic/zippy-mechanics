import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Owner only: list Google reviews the owner copied from the Zippy Google Business profile. */
export async function GET() {
  const user = await requireUser(["admin"]);
  if (isResponse(user)) return user;
  const reviews = await sql(
    "select id, reviewer_name, rating, review_text, to_char(review_date, 'YYYY-MM-DD') as review_date from google_reviews order by google_reviews.review_date desc, created_at desc",
  );
  return Response.json({ reviews });
}

/** Owner only: add a real Google review. */
export async function POST(request: Request) {
  const user = await requireUser(["admin"]);
  if (isResponse(user)) return user;
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ error: "You do not have access to that." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { reviewerName?: unknown; rating?: unknown; text?: unknown; date?: unknown } | null;
  if (!body) return Response.json({ error: "Enter the review details." }, { status: 400 });
  const name = typeof body.reviewerName === "string" ? body.reviewerName.trim() : "";
  const rating = Number(body.rating);
  // Keep the review text exactly as written, apart from surrounding whitespace.
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const date = typeof body.date === "string" ? body.date.trim() : "";
  if (!name || name.length > 120) return Response.json({ error: "Enter the reviewer's name as shown on Google." }, { status: 400 });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return Response.json({ error: "Choose a rating from 1 to 5." }, { status: 400 });
  if (text.length > 5000) return Response.json({ error: "The review text is too long." }, { status: 400 });
  const parsed = new Date(date + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return Response.json({ error: "Enter the date of the review." }, { status: 400 });
  }
  if (parsed.getTime() > Date.now() + 36 * 60 * 60 * 1000) {
    return Response.json({ error: "The review date cannot be in the future." }, { status: 400 });
  }
  const dup = await sql(
    "select id from google_reviews where reviewer_name = $1 and rating = $2 and review_text = $3 and review_date = $4::date",
    [name, rating, text, date],
  );
  if (dup[0]) return Response.json({ error: "This Google review was already added." }, { status: 409 });
  const rows = await sql<{ id: string }>(
    "insert into google_reviews (reviewer_name, rating, review_text, review_date, created_by) values ($1, $2, $3, $4::date, $5) returning id",
    [name, rating, text, date, user.id],
  );
  return Response.json({ ok: true, id: rows[0].id });
}

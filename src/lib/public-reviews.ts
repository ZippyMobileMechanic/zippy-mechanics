import { isServiceId, SERVICE_BY_ID } from "./catalog";
import { sql } from "./db";
import type { PublicReview, PublicReviews } from "./review-types";

const FILTER = `
  from reviews r
  join jobs j on j.id = r.job_id and j.customer_id = r.customer_id
  join users u on u.id = r.customer_id
  where j.status = 'completed'
    and j.payment_status in ('stripe_paid', 'zelle_authorized', 'zelle_paid', 'cashapp_authorized', 'cashapp_paid')
    and u.role in ('customer', 'dealership', 'fleet', 'insurer')
    and (j.mechanic_id is null or j.mechanic_id <> u.id)
    and not exists (select 1 from staff_members sm where sm.user_id = u.id)
    and split_part(split_part(lower(u.email), '@', 1), '+', 1) not in ('zippymobilemechanicowner', 'zippymechanicsupport', 'adroitmotorsports')
    and split_part(lower(u.email), '@', 2) not in ('example.com', 'example.org', 'example.net', 'zippy.demo')
    and split_part(lower(u.email), '@', 2) !~ '\\.(test|invalid|example|demo)$'
    and split_part(lower(u.email), '@', 1) !~ '(^|[+._-])(test|demo|zippy-launch-test)'
    and not exists (select 1 from users o where o.role in ('admin', 'staff') and lower(o.email) = lower(u.email))
    and u.name !~* '(zippy (email|launch) test|^test$|^test |\\(test\\))'
    and j.problem !~* '(^|[^a-z])(email test|launch test)([^a-z]|$)'
`;

function publicName(name: string): string {
  const clean = (name ?? "").trim();
  if (!clean || clean.includes("@")) return "Zippy customer";
  const parts = clean.split(/\s+/).filter((p) => /\p{L}/u.test(p));
  if (!parts.length) return "Zippy customer";
  if (parts.length === 1) return parts[0];
  const initial = Array.from(parts[parts.length - 1]).find((c) => /\p{L}/u.test(c));
  return parts[0] + (initial ? " " + initial.toUpperCase() + "." : "");
}

/** Only real in-app reviews from completed, paid jobs and real Google reviews added by the owner. */
export async function getPublicReviews(): Promise<PublicReviews> {
  const [rows, google, totals] = await Promise.all([
    sql<{ id: string; name: string; rating: number; comment: string; service_type: string; is_emergency: boolean; created_at: string | Date }>(
      "select r.id, u.name, r.rating, r.comment, j.service_type, j.is_emergency, r.created_at " + FILTER + " order by r.created_at desc limit 12",
    ),
    sql<{ id: string; reviewer_name: string; rating: number; review_text: string; review_date: string }>(
      "select id, reviewer_name, rating, review_text, to_char(review_date, 'YYYY-MM-DD') as review_date from google_reviews order by google_reviews.review_date desc, created_at desc limit 12",
    ),
    sql<{ count: number; average: string | null }>(
      "select count(*)::int as count, round(avg(x.rating)::numeric, 1)::text as average from (select r.rating " + FILTER + " union all select rating from google_reviews) x",
    ),
  ]);

  const reviews: PublicReview[] = [
    ...rows.map((r): PublicReview => ({
      id: "job-" + r.id,
      source: "job",
      name: publicName(r.name),
      rating: Number(r.rating),
      text: (r.comment ?? "").trim(),
      service: r.is_emergency ? "Roadside assistance" : r.service_type === "inspection" ? "Claim photo inspection" : isServiceId(r.service_type) ? SERVICE_BY_ID[r.service_type].label : "Mobile mechanic service",
      date: new Date(r.created_at).toLocaleDateString("en-CA", { timeZone: "America/Chicago" }),
    })),
    ...google.map((g): PublicReview => ({
      id: "google-" + g.id,
      source: "google",
      name: g.reviewer_name,
      rating: Number(g.rating),
      text: g.review_text,
      service: "",
      date: g.review_date,
    })),
  ];
  reviews.sort((a, b) => b.date.localeCompare(a.date));
  return {
    reviews: reviews.slice(0, 12),
    count: totals[0]?.count ?? 0,
    average: totals[0]?.average == null ? null : Number(totals[0].average),
  };
}

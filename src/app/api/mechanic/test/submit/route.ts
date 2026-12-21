import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { submitAttempt } from "@/lib/skills-test";
import type { AttemptRow } from "@/lib/skills-test";

/** Score the attempt on the server. Correct answers are never returned. */
export async function POST(request: Request) {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const body = ((await request.json().catch(() => null)) ?? {}) as { attemptId?: string };
  const rows = await sql<AttemptRow>(
    "select * from mechanic_test_attempts where id = $1 and mechanic_id = $2 and submitted_at is null",
    [String(body.attemptId ?? ""), user.id],
  );
  if (!rows[0]) return Response.json({ error: "No test attempt is in progress." }, { status: 400 });
  const unanswered = rows[0].question_order.filter((qid) => rows[0].answers[qid] === undefined).length;
  if (unanswered > 0) return Response.json({ error: "Answer every question before submitting. " + unanswered + " left." }, { status: 400 });
  const result = await submitAttempt(rows[0]);
  return Response.json({ result });
}

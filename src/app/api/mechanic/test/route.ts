import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { clientQuestions, startAttempt, testStatus } from "@/lib/skills-test";
import type { AttemptRow } from "@/lib/skills-test";

export async function GET() {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const status = await testStatus(user.id);
  let attempt = null;
  if (status.inProgressAttemptId) {
    const rows = await sql<AttemptRow>("select * from mechanic_test_attempts where id = $1", [status.inProgressAttemptId]);
    if (rows[0]) attempt = { id: rows[0].id, questions: clientQuestions(rows[0]) };
  }
  return Response.json({ status, attempt });
}

/** Start or resume an attempt. Returns questions without correct answers. */
export async function POST() {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const result = await startAttempt(user.id);
  if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ attempt: { id: result.attempt.id, questions: clientQuestions(result.attempt) }, status: await testStatus(user.id) });
}

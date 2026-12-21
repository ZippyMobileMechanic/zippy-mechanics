import { isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { saveAnswer } from "@/lib/skills-test";
import type { AttemptRow } from "@/lib/skills-test";

export async function POST(request: Request) {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  const body = ((await request.json().catch(() => null)) ?? {}) as { attemptId?: string; questionId?: string; choice?: number };
  const rows = await sql<AttemptRow>(
    "select * from mechanic_test_attempts where id = $1 and mechanic_id = $2 and submitted_at is null",
    [String(body.attemptId ?? ""), user.id],
  );
  if (!rows[0]) return Response.json({ error: "No test attempt is in progress." }, { status: 400 });
  const ok = await saveAnswer(rows[0], String(body.questionId ?? ""), Number(body.choice));
  if (!ok) return Response.json({ error: "That answer could not be saved." }, { status: 400 });
  return Response.json({ ok: true });
}

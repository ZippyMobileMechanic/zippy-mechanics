import { clearSession, isResponse, requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

export async function DELETE(request: Request) {
  const user = await requireUser();
  if (isResponse(user)) return user;
  if (user.role === "admin") {
    return Response.json({ error: "The owner account cannot be deleted from the app." }, { status: 400 });
  }
  const body = (await request.json().catch(() => null)) as { password?: string } | null;
  const password = body?.password ?? "";
  const rows = await sql<{ password_hash: string }>("select password_hash from users where id = $1", [user.id]);
  if (!rows[0] || !(await verifyPassword(password, rows[0].password_hash))) {
    return Response.json({ error: "Enter your password to delete this account." }, { status: 400 });
  }

  await sql("delete from reviews where customer_id = $1 or mechanic_id = $1", [user.id]);
  await sql("delete from jobs where customer_id = $1", [user.id]);
  await sql("update jobs set mechanic_id = null where mechanic_id = $1", [user.id]);
  await sql("update job_events set actor_id = null where actor_id = $1", [user.id]);
  await sql("delete from users where id = $1", [user.id]);
  await clearSession();
  return Response.json({ ok: true });
}

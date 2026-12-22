import { currentUser } from "@/lib/auth";
import { currentDesk } from "@/lib/staff";

/** Who is signed in on the owner desk, and which areas their role may use. */
export async function GET() {
  const access = await currentDesk();
  if (!access) {
    const signedIn = (await currentUser()) !== null;
    return Response.json({ error: signedIn ? "You do not have access to that." : "Sign in to continue." }, { status: signedIn ? 403 : 401 });
  }
  return Response.json({
    deskRole: access.deskRole,
    areas: access.areas,
    name: access.user.name,
  });
}

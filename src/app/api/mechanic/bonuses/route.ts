import { isResponse, requireUser } from "@/lib/auth";
import { mechanicBonusSummary } from "@/lib/bonuses";

export async function GET() {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  return Response.json(await mechanicBonusSummary(user.id));
}

import { isResponse, requireUser } from "@/lib/auth";
import { customerRewards } from "@/lib/loyalty";

/** The signed-in customer's Zippy Rewards balance, rewards, and points history. Customers only. */
export async function GET() {
  const user = await requireUser(["customer"]);
  if (isResponse(user)) return user;
  return Response.json(await customerRewards(user.id));
}

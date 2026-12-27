import { isResponse, requireUser } from "@/lib/auth";

// Mechanics never collect payment and have no Stripe payout account. Customers pay Zippy; Zippy pays mechanics.
const GONE = { error: "Mechanics do not collect payment. Customers pay Zippy directly, and Zippy pays mechanics." };

export async function GET() {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  return Response.json(GONE, { status: 410 });
}

export async function POST() {
  const user = await requireUser(["mechanic"]);
  if (isResponse(user)) return user;
  return Response.json(GONE, { status: 410 });
}

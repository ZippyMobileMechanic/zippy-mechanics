import { getPublicReviews } from "@/lib/public-reviews";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await getPublicReviews(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("public reviews failed:", error instanceof Error ? error.message.slice(0, 160) : "error");
    return Response.json({ error: "Reviews could not be loaded." }, { status: 500 });
  }
}

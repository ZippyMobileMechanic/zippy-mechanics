import { platformFeePercent } from "@/lib/fees";
import { nearestRoadsideMechanics, roadsidePriceCents, roadsideQuote, roadsideType, ROADSIDE_TYPES } from "@/lib/roadside";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const price = roadsidePriceCents();
  if (!url.searchParams.has("lat")) {
    return Response.json({
      priceCents: price,
      platformFeePercent: platformFeePercent(),
      types: ROADSIDE_TYPES.map(({ id, label, blurb, battery }) => ({ id, label, blurb, battery })),
    });
  }
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  const typeId = url.searchParams.get("type") ?? "";
  const type = roadsideType(typeId);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return Response.json({ error: "Share or enter your location." }, { status: 400 });
  if (!type) return Response.json({ error: "Pick a roadside service." }, { status: 400 });
  const mechanics = await nearestRoadsideMechanics(lat, lng, typeId);
  const batteryCents = type.battery ? mechanics[0]?.battery_price_cents ?? 18900 : 0;
  return Response.json({
    type: type.id,
    quote: roadsideQuote(batteryCents),
    nearbyCount: mechanics.length,
    nearest: mechanics.slice(0, 5).map((mechanic) => ({
      name: mechanic.display_name,
      miles: Math.round(mechanic.miles * 10) / 10,
      rating: Number(mechanic.rating_avg),
      batteryPriceCents: mechanic.battery_price_cents,
    })),
  });
}

import { WEEKDAYS, type Availability } from "@/lib/catalog";
import { sql } from "@/lib/db";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const rows = await sql<{ availability: Availability; status: string }>(
    "select availability, status from mechanic_profiles where user_id = $1",
    [id],
  );
  const profile = rows[0];
  if (!profile || profile.status !== "approved") {
    return Response.json({ error: "That mechanic is not available." }, { status: 404 });
  }
  const availability = profile.availability ?? {};
  const slots: string[] = [];
  const now = new Date();
  for (let day = 0; day < 4 && slots.length < 12; day += 1) {
    const date = new Date(now);
    date.setDate(now.getDate() + day);
    const key = WEEKDAYS[date.getDay()];
    const window = availability[key];
    if (!window) continue;
    const [startHour, startMinute] = window[0].split(":").map(Number);
    const [endHour] = window[1].split(":").map(Number);
    for (let hour = startHour; hour < endHour; hour += 1) {
      const slot = new Date(date);
      slot.setHours(hour, startMinute || 0, 0, 0);
      if (slot.getTime() < now.getTime() + 45 * 60 * 1000) continue;
      slots.push(slot.toISOString());
      if (slots.length >= 12) break;
    }
  }
  return Response.json({ slots });
}

import { userId } from "@/lib/auth";
import { asUser, dbProblem, problem, sql } from "@/lib/db";
import { districtAt } from "@/lib/place";

export async function GET() {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const [wells, levels, quality, [admin]] = await asUser(
    user,
    sql`select id, name, district, lon, lat, depth_ft, pump, crop from wells where owner_id = ${user} order by created_at`,
    sql`select l.id, l.well_id, l.measured_on::text, l.level_ft::float8, l.needs_check, l.photo is not null as has_photo
        from levels l order by l.measured_on`,
    sql`select q.id, q.well_id, q.tested_on::text, q.arsenic, q.tds, q.method, q.verified
        from quality q join wells w on w.id = q.well_id where w.owner_id = ${user} order by q.tested_on desc`,
    sql`select is_admin() as admin`,
  );
  return Response.json({ wells, levels, quality, admin: admin.admin });
}

export async function POST(request: Request) {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const b = await request.json().catch(() => null);
  const lon = Number(b?.lon);
  const lat = Number(b?.lat);
  if (!b?.id || !b?.name || !b.lon || !b.lat || !Number.isFinite(lon) || !Number.isFinite(lat)) return problem("A name and a location are needed.");
  const district = districtAt(lon, lat);
  if (!district) return problem("That place is outside Punjab and KP.");
  try {
    const [[{ n }]] = await asUser(user, sql`select count(*)::int as n from wells where owner_id = ${user}`);
    if ((n as number) >= 50) return problem("You can add up to 50 wells.");
    await asUser(
      user,
      sql`insert into wells (id, owner_id, name, district, lon, lat, depth_ft, pump, crop)
          values (${b.id}, ${user}, ${String(b.name).trim()}, ${district}, ${lon}, ${lat}, ${b.depth_ft || null}, ${b.pump || null}, ${b.crop || null})
          on conflict (id) do nothing`,
    );
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    return dbProblem(error);
  }
}

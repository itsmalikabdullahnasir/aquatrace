import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const [wells, districts] = await sql.transaction([
    sql`select id, district, lon, lat, is_example, level_ft::float8, arsenic, tds, method, verified from public_wells limit 5000`,
    sql`select district, wells, ft_per_year::float8 from district_levels`,
  ]);
  return Response.json({ wells, districts }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } });
}

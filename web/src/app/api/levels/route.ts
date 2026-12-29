import { userId } from "@/lib/auth";
import { asUser, dbProblem, problem, sql } from "@/lib/db";

export async function POST(request: Request) {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const b = await request.json().catch(() => null);
  if (!b?.id || !b.well_id || !b.measured_on || b.level_ft === "" || b.level_ft == null) return problem("A date and a water level are needed.");
  try {
    const [[row]] = await asUser(
      user,
      sql`insert into levels (id, well_id, measured_on, level_ft, photo)
          values (${b.id}, ${b.well_id}, ${b.measured_on}, ${b.level_ft}, ${b.photo || null})
          on conflict (id) do update set id = excluded.id returning needs_check`,
    );
    return Response.json({ ok: true, needs_check: row.needs_check }, { status: 201 });
  } catch (error) {
    return dbProblem(error);
  }
}

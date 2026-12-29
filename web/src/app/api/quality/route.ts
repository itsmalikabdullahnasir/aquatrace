import { userId } from "@/lib/auth";
import { asUser, dbProblem, problem, sql } from "@/lib/db";

export async function POST(request: Request) {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const b = await request.json().catch(() => null);
  if (!b?.id || !b.well_id || !b.tested_on || (!b.arsenic && !b.tds)) return problem("A date and at least one result are needed.");
  if (b.method === "lab" && !b.photo) return problem("Please add a photo of the lab report.");
  try {
    await asUser(
      user,
      sql`insert into quality (id, well_id, tested_on, arsenic, tds, method, photo)
          values (${b.id}, ${b.well_id}, ${b.tested_on}, ${b.arsenic || null}, ${b.tds || null}, ${b.method}, ${b.photo || null})
          on conflict (id) do update set id = excluded.id`,
    );
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) {
    return dbProblem(error);
  }
}

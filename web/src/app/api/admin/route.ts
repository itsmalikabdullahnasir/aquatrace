import { userId } from "@/lib/auth";
import { asUser, dbProblem, problem, sql } from "@/lib/db";

export async function GET() {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const [[{ admin }], reports] = await asUser(
    user,
    sql`select is_admin() as admin`,
    sql`select q.id, q.tested_on::text, q.arsenic, q.tds, q.photo, w.district from quality q join wells w on w.id = q.well_id
        where is_admin() and q.method = 'lab' and not q.verified order by q.created_at limit 20`,
  );
  return admin ? Response.json({ reports }) : problem("This page is for admins.", 403);
}

export async function POST(request: Request) {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const b = await request.json().catch(() => null);
  try {
    const [rows] = await asUser(user, sql`update quality set verified = true where id = ${b?.id} and is_admin() returning id`);
    return rows.length ? Response.json({ ok: true }) : problem("This page is for admins.", 403);
  } catch (error) {
    return dbProblem(error);
  }
}

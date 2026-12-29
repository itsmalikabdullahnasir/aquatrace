import { userId } from "@/lib/auth";
import { asUser, dbProblem, problem, sql } from "@/lib/db";

export async function DELETE(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await userId();
  if (!user) return problem("Please sign in.", 401);
  const { id } = await params;
  try {
    const [gone] = await asUser(user, sql`delete from wells where id = ${id} returning id`);
    return gone.length ? Response.json({ ok: true }) : problem("That well is not yours.", 403);
  } catch (error) {
    return dbProblem(error);
  }
}

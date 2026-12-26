import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { roleProfiles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const current = await getCurrentUser();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (current.role !== "admin") {
    return NextResponse.json({ error: "Forbidden — Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await req.json()) as { adminApproved?: boolean };
  if (typeof body.adminApproved !== "boolean") {
    return NextResponse.json({ error: "adminApproved boolean is required." }, { status: 400 });
  }

  await db
    .update(roleProfiles)
    .set({ adminApproved: body.adminApproved ? 1 : 0 })
    .where(eq(roleProfiles.id, id));

  const [updated] = await db
    .select()
    .from(roleProfiles)
    .where(eq(roleProfiles.id, id))
    .limit(1);

  if (!updated) {
    return NextResponse.json({ error: "Role profile not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, roleProfile: updated });
}

import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { jobs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = (await req.json()) as {
    status?: string;
    notes?: string;
    contactEmail?: string;
    contactWhatsapp?: string;
    contactName?: string;
  };

  const updates: Partial<typeof jobs.$inferInsert> = {};
  if (typeof body.status === "string") updates.status = body.status;
  if (typeof body.notes === "string") updates.notes = body.notes;
  if (typeof body.contactEmail === "string") updates.contactEmail = body.contactEmail.trim();
  if (typeof body.contactWhatsapp === "string") {
    updates.contactWhatsapp = body.contactWhatsapp.trim();
  }
  if (typeof body.contactName === "string") updates.contactName = body.contactName.trim();

  await db
    .update(jobs)
    .set(updates)
    .where(and(eq(jobs.id, id), eq(jobs.userId, user.id)));

  const [updated] = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, id), eq(jobs.userId, user.id)))
    .limit(1);

  if (!updated) return NextResponse.json({ error: "Job not found" }, { status: 404 });
  return NextResponse.json({ job: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  await db.delete(jobs).where(and(eq(jobs.id, id), eq(jobs.userId, user.id)));
  return NextResponse.json({ ok: true });
}

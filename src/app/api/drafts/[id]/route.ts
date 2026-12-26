import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { emailDrafts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = (await req.json()) as {
    toEmail?: string;
    toName?: string;
    subject?: string;
    body?: string;
    status?: string;
  };

  const updates: Partial<typeof emailDrafts.$inferInsert> = {
    updatedAt: new Date().toISOString(),
  };
  if (typeof body.toEmail === "string") updates.toEmail = body.toEmail.trim();
  if (typeof body.toName === "string") updates.toName = body.toName.trim();
  if (typeof body.subject === "string") updates.subject = body.subject;
  if (typeof body.body === "string") updates.body = body.body;
  if (typeof body.status === "string") updates.status = body.status;

  await db
    .update(emailDrafts)
    .set(updates)
    .where(and(eq(emailDrafts.id, id), eq(emailDrafts.userId, user.id)));

  const [updated] = await db
    .select()
    .from(emailDrafts)
    .where(and(eq(emailDrafts.id, id), eq(emailDrafts.userId, user.id)))
    .limit(1);

  if (!updated) return NextResponse.json({ error: "Draft not found" }, { status: 404 });
  return NextResponse.json({ draft: updated });
}

import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { roleProfiles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = (await req.json()) as Record<string, unknown>;

  const updates: Partial<typeof roleProfiles.$inferInsert> = {};
  if (typeof body.title === "string") updates.title = body.title.trim();
  if (typeof body.keywords === "string") updates.keywords = body.keywords.trim();
  if (typeof body.excludeKeywords === "string") updates.excludeKeywords = body.excludeKeywords.trim();
  if (typeof body.locations === "string") updates.locations = body.locations.trim();
  if (typeof body.remoteOnly === "boolean") updates.remoteOnly = body.remoteOnly ? 1 : 0;
  if (Array.isArray(body.sources)) updates.sources = JSON.stringify(body.sources);
  if (typeof body.atsCompanies === "string") updates.atsCompanies = body.atsCompanies.trim();
  if (typeof body.minMatchScore === "number") updates.minMatchScore = body.minMatchScore;
  if (typeof body.scheduleIntervalHours === "number") {
    updates.scheduleIntervalHours = body.scheduleIntervalHours;
  }
  if (typeof body.autoNotifyWhatsapp === "boolean") {
    updates.autoNotifyWhatsapp = body.autoNotifyWhatsapp ? 1 : 0;
  }
  if (typeof body.autoNotifyEmail === "boolean") {
    updates.autoNotifyEmail = body.autoNotifyEmail ? 1 : 0;
  }
  if (typeof body.autoPushGmailDraft === "boolean") {
    updates.autoPushGmailDraft = body.autoPushGmailDraft ? 1 : 0;
  }
  if (typeof body.autoSyncSheets === "boolean") {
    updates.autoSyncSheets = body.autoSyncSheets ? 1 : 0;
  }
  if (typeof body.isActive === "boolean") updates.isActive = body.isActive ? 1 : 0;

  await db
    .update(roleProfiles)
    .set(updates)
    .where(and(eq(roleProfiles.id, id), eq(roleProfiles.userId, user.id)));

  const [updated] = await db
    .select()
    .from(roleProfiles)
    .where(and(eq(roleProfiles.id, id), eq(roleProfiles.userId, user.id)))
    .limit(1);

  if (!updated) return NextResponse.json({ error: "Role profile not found" }, { status: 404 });
  return NextResponse.json({ role: updated });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  await db
    .delete(roleProfiles)
    .where(and(eq(roleProfiles.id, id), eq(roleProfiles.userId, user.id)));

  return NextResponse.json({ ok: true });
}

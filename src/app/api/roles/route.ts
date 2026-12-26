import crypto from "crypto";
import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { roleProfiles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select()
    .from(roleProfiles)
    .where(eq(roleProfiles.userId, user.id))
    .orderBy(desc(roleProfiles.createdAt));

  return NextResponse.json({ roles: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as {
    title?: string;
    keywords?: string;
    excludeKeywords?: string;
    locations?: string;
    remoteOnly?: boolean;
    sources?: string[];
    atsCompanies?: string;
    minMatchScore?: number;
    scheduleIntervalHours?: number;
    autoNotifyWhatsapp?: boolean;
    autoNotifyEmail?: boolean;
    autoPushGmailDraft?: boolean;
    autoSyncSheets?: boolean;
  };

  const title = (body.title || "").trim();
  const keywords = (body.keywords || "").trim();
  if (!title || !keywords) {
    return NextResponse.json(
      { error: "Role title and keywords are required." },
      { status: 400 }
    );
  }

  const sources =
    Array.isArray(body.sources) && body.sources.length > 0
      ? body.sources
      : ["linkedin", "naukri", "internshala", "wellfound", "web_search", "hn_hiring", "remoteok"];

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await db.insert(roleProfiles).values({
    id,
    userId: user.id,
    title,
    keywords,
    excludeKeywords: (body.excludeKeywords || "").trim(),
    locations: (body.locations || "Remote, Worldwide").trim(),
    remoteOnly: body.remoteOnly === false ? 0 : 1,
    sources: JSON.stringify(sources),
    atsCompanies: (body.atsCompanies || "").trim(),
    minMatchScore: typeof body.minMatchScore === "number" ? body.minMatchScore : 30,
    scheduleIntervalHours:
      typeof body.scheduleIntervalHours === "number" ? body.scheduleIntervalHours : 6,
    autoNotifyWhatsapp: body.autoNotifyWhatsapp === false ? 0 : 1,
    autoNotifyEmail: body.autoNotifyEmail === false ? 0 : 1,
    autoPushGmailDraft: body.autoPushGmailDraft ? 1 : 0,
    autoSyncSheets: body.autoSyncSheets === false ? 0 : 1,
    isActive: 1,
    adminApproved: user.role === "admin" ? 1 : 0,
    createdAt: now,
  });

  const [created] = await db.select().from(roleProfiles).where(eq(roleProfiles.id, id)).limit(1);
  return NextResponse.json({ role: created }, { status: 201 });
}

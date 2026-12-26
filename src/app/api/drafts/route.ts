import crypto from "crypto";
import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { emailDrafts, jobs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateOutreachDraft } from "@/lib/drafts/generator";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select({
      draft: emailDrafts,
      job: jobs,
    })
    .from(emailDrafts)
    .innerJoin(jobs, eq(emailDrafts.jobId, jobs.id))
    .where(eq(emailDrafts.userId, user.id))
    .orderBy(desc(emailDrafts.updatedAt));

  return NextResponse.json({ drafts: rows });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as { jobId?: string };
  if (!body.jobId) {
    return NextResponse.json({ error: "jobId is required" }, { status: 400 });
  }

  const [job] = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, body.jobId), eq(jobs.userId, user.id)))
    .limit(1);

  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  const generated = await generateOutreachDraft(user, job);
  const now = new Date().toISOString();

  const [existing] = await db
    .select()
    .from(emailDrafts)
    .where(and(eq(emailDrafts.jobId, job.id), eq(emailDrafts.userId, user.id)))
    .limit(1);

  if (existing) {
    await db
      .update(emailDrafts)
      .set({
        toEmail: job.contactEmail || existing.toEmail,
        toName: job.contactName || existing.toName,
        subject: generated.subject,
        body: generated.body,
        updatedAt: now,
      })
      .where(eq(emailDrafts.id, existing.id));

    const [updated] = await db
      .select()
      .from(emailDrafts)
      .where(eq(emailDrafts.id, existing.id))
      .limit(1);
    return NextResponse.json({ draft: updated });
  }

  const id = crypto.randomUUID();
  await db.insert(emailDrafts).values({
    id,
    userId: user.id,
    jobId: job.id,
    toEmail: job.contactEmail || "",
    toName: job.contactName || "",
    subject: generated.subject,
    body: generated.body,
    status: "draft",
    createdAt: now,
    updatedAt: now,
  });

  const [created] = await db.select().from(emailDrafts).where(eq(emailDrafts.id, id)).limit(1);
  return NextResponse.json({ draft: created }, { status: 201 });
}

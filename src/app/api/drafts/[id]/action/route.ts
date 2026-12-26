import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { emailDrafts, jobs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { pushDraftToGmailImap, sendEmailViaUserOrPlatform } from "@/lib/notifications/email";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const body = (await req.json()) as {
    action: "push_gmail_draft" | "send_smtp" | "mark_sent";
    toEmail?: string;
    subject?: string;
    body?: string;
  };

  const [draft] = await db
    .select()
    .from(emailDrafts)
    .where(and(eq(emailDrafts.id, id), eq(emailDrafts.userId, user.id)))
    .limit(1);

  if (!draft) return NextResponse.json({ error: "Draft not found" }, { status: 404 });

  const toEmail = (body.toEmail ?? draft.toEmail ?? "").trim();
  const subject = body.subject ?? draft.subject;
  const mailBody = body.body ?? draft.body;
  const now = new Date().toISOString();

  if (body.action === "push_gmail_draft") {
    const res = await pushDraftToGmailImap(user, {
      toEmail,
      subject,
      body: mailBody,
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.detail }, { status: 400 });
    }
    await db
      .update(emailDrafts)
      .set({
        toEmail,
        subject,
        body: mailBody,
        status: "pushed_to_gmail",
        gmailDraftUid: res.uid || "",
        updatedAt: now,
      })
      .where(eq(emailDrafts.id, draft.id));

    return NextResponse.json({ ok: true, detail: res.detail });
  }

  if (body.action === "send_smtp") {
    if (!toEmail) {
      return NextResponse.json(
        { ok: false, error: "Recipient email is required before sending." },
        { status: 400 }
      );
    }
    const res = await sendEmailViaUserOrPlatform(user, {
      to: toEmail,
      subject,
      text: mailBody,
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: res.detail }, { status: 400 });
    }
    await db
      .update(emailDrafts)
      .set({
        toEmail,
        subject,
        body: mailBody,
        status: "sent",
        sentAt: now,
        updatedAt: now,
      })
      .where(eq(emailDrafts.id, draft.id));

    await db
      .update(jobs)
      .set({ status: "applied" })
      .where(and(eq(jobs.id, draft.jobId), eq(jobs.userId, user.id)));

    return NextResponse.json({ ok: true, detail: res.detail });
  }

  if (body.action === "mark_sent") {
    await db
      .update(emailDrafts)
      .set({
        toEmail,
        subject,
        body: mailBody,
        status: "sent",
        sentAt: now,
        updatedAt: now,
      })
      .where(eq(emailDrafts.id, draft.id));

    await db
      .update(jobs)
      .set({ status: "applied" })
      .where(and(eq(jobs.id, draft.jobId), eq(jobs.userId, user.id)));

    return NextResponse.json({ ok: true, detail: "Marked as sent." });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}

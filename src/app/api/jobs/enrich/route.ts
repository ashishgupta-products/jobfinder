import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { emailDrafts, jobs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { enrichJobContacts } from "@/lib/scraper/contactExtractor";
import { generateOutreachDraft } from "@/lib/drafts/generator";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const userJobs = await db
    .select()
    .from(jobs)
    .where(eq(jobs.userId, user.id))
    .orderBy(desc(jobs.discoveredAt))
    .limit(25);

  let updatedCount = 0;
  let emailsFound = 0;
  let whatsappFound = 0;

  // Process concurrently in batches of 4
  for (let i = 0; i < userJobs.length; i += 4) {
    const batch = userJobs.slice(i, i + 4);
    await Promise.all(
      batch.map(async (job) => {
        const contacts = await enrichJobContacts(
          {
            externalKey: job.externalKey,
            title: job.title,
            company: job.company,
            companyDomain: job.companyDomain || undefined,
            companyUrl: job.companyUrl || undefined,
            location: job.location || "",
            remote: job.remote === 1,
            source: job.source,
            applyUrl: job.applyUrl,
            descriptionText: job.descriptionSnippet || "",
            tags: [],
            hintContactName: job.contactName || undefined,
            hintContactRole: job.contactRole || undefined,
            hintContactLinkedin: job.contactLinkedin || undefined,
          },
          { crawlWebsite: true }
        );

        const nextEmail = contacts.contactEmail || "";
        const nextName = contacts.contactName || job.contactName || "";
        const nextRole = contacts.contactRole || job.contactRole || "";
        const nextWhatsapp = contacts.contactWhatsapp || job.contactWhatsapp || "";
        const nextLinkedin = contacts.contactLinkedin || job.contactLinkedin || "";

        if (nextEmail) emailsFound++;
        if (nextWhatsapp) whatsappFound++;

        await db
          .update(jobs)
          .set({
            companyDomain: contacts.companyDomain,
            companyUrl: contacts.companyUrl,
            contactName: nextName,
            contactRole: nextRole,
            contactEmail: nextEmail,
            contactEmailSource: contacts.contactEmailSource || job.contactEmailSource,
            contactEmailConfidence: contacts.contactEmailConfidence || job.contactEmailConfidence,
            allEmails: JSON.stringify(contacts.allEmails),
            contactWhatsapp: nextWhatsapp,
            allPhones: JSON.stringify(contacts.allPhones),
            contactLinkedin: nextLinkedin,
            contactTwitter: contacts.contactTwitter || job.contactTwitter,
          })
          .where(and(eq(jobs.id, job.id), eq(jobs.userId, user.id)));

        // Refresh draft recipient & greeting if draft is still unsent
        const [draft] = await db
          .select()
          .from(emailDrafts)
          .where(and(eq(emailDrafts.jobId, job.id), eq(emailDrafts.userId, user.id)))
          .limit(1);

        if (draft && draft.status === "draft") {
          const updatedJob = {
            ...job,
            contactName: nextName,
            contactRole: nextRole,
            contactEmail: nextEmail,
          };
          const regenerated = await generateOutreachDraft(user, updatedJob);
          await db
            .update(emailDrafts)
            .set({
              toEmail: nextEmail || draft.toEmail,
              toName: nextName || draft.toName,
              subject: regenerated.subject,
              body: regenerated.body,
              updatedAt: new Date().toISOString(),
            })
            .where(eq(emailDrafts.id, draft.id));
        }

        updatedCount++;
      })
    );
  }

  return NextResponse.json({
    ok: true,
    processed: updatedCount,
    emailsFound,
    whatsappFound,
  });
}

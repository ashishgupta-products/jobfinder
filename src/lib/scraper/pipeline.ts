import crypto from "crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db, ensureDb } from "@/db";
import {
  deliveryLogs,
  emailDrafts,
  jobs,
  roleProfiles,
  scanRuns,
  type JobRow,
  type RoleProfileRow,
  type UserRow,
} from "@/db/schema";
import { gatherJobsFromSources } from "./sources";
import { scoreJobMatch } from "./matcher";
import { enrichJobContacts } from "./contactExtractor";
import type { JobSourceId, RawJobListing } from "./types";
import { generateOutreachDraft } from "@/lib/drafts/generator";
import { formatWhatsappDigest, sendWhatsappMessage } from "@/lib/notifications/whatsapp";
import {
  buildJobDigestEmail,
  pushDraftToGmailImap,
  sendEmailViaUserOrPlatform,
} from "@/lib/notifications/email";
import { syncJobsToGoogleSheetsWebhook } from "@/lib/notifications/sheets";

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;

  async function runWorker() {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runWorker());
  await Promise.all(workers);
  return results;
}

export interface ScanExecutionResult {
  scanRunId: string;
  jobsFound: number;
  newJobsSaved: number;
  contactsEnriched: number;
  draftsCreated: number;
  deliveries: Array<{ channel: string; status: string; detail: string }>;
}

export async function runRoleScanPipeline(
  user: UserRow,
  profile: RoleProfileRow,
  triggerType: "manual" | "cron" = "manual"
): Promise<ScanExecutionResult> {
  await ensureDb();
  const scanRunId = crypto.randomUUID();
  const startedAt = new Date().toISOString();

  await db.insert(scanRuns).values({
    id: scanRunId,
    userId: user.id,
    roleProfileId: profile.id,
    triggerType,
    status: "running",
    startedAt,
  });

  try {
    let sources: JobSourceId[] = ["hn_hiring", "remoteok", "remotive", "arbeitnow"];
    try {
      const parsed = JSON.parse(profile.sources);
      if (Array.isArray(parsed) && parsed.length > 0) {
        sources = parsed as JobSourceId[];
      }
    } catch {
      // keep default
    }

    const rawJobs = await gatherJobsFromSources({
      sources,
      roleTitle: profile.title,
      keywords: profile.keywords,
      locations: profile.locations || "",
      atsCompanies: profile.atsCompanies || "",
    });

    const minScore = profile.minMatchScore ?? 30;
    const scored: Array<{ raw: RawJobListing; score: number; reasons: string[] }> = [];

    for (const raw of rawJobs) {
      const match = scoreJobMatch(raw, profile);
      if (!match.excluded && match.score >= minScore) {
        scored.push({ raw, score: match.score, reasons: match.reasons });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const topCandidates = scored.slice(0, 25);

    // Filter out already stored jobs for this user
    let existingKeys = new Set<string>();
    if (topCandidates.length > 0) {
      const existing = await db
        .select({ externalKey: jobs.externalKey })
        .from(jobs)
        .where(
          and(
            eq(jobs.userId, user.id),
            inArray(
              jobs.externalKey,
              topCandidates.map((c) => c.raw.externalKey)
            )
          )
        );
      existingKeys = new Set(existing.map((e) => e.externalKey));
    }

    const freshCandidates = topCandidates.filter((c) => !existingKeys.has(c.raw.externalKey)).slice(0, 15);

    // Enrich contacts concurrently (max 4 at once)
    const enrichedList = await mapWithConcurrency(freshCandidates, 4, async (candidate) => {
      const contacts = await enrichJobContacts(candidate.raw, { crawlWebsite: true });
      return { candidate, contacts };
    });

    const savedJobs: JobRow[] = [];
    let contactsEnriched = 0;
    let draftsCreated = 0;
    const nowIso = new Date().toISOString();

    for (const { candidate, contacts } of enrichedList) {
      const { raw, score, reasons } = candidate;
      const jobId = crypto.randomUUID();
      const hasContact = Boolean(contacts.contactEmail || contacts.contactWhatsapp || contacts.contactName);
      if (hasContact) contactsEnriched++;

      const jobRecord: JobRow = {
        id: jobId,
        userId: user.id,
        roleProfileId: profile.id,
        externalKey: raw.externalKey,
        title: raw.title,
        company: raw.company,
        companyDomain: contacts.companyDomain,
        companyUrl: contacts.companyUrl,
        location: raw.location,
        remote: raw.remote ? 1 : 0,
        salary: raw.salary || "",
        source: raw.source,
        applyUrl: raw.applyUrl,
        descriptionSnippet: raw.descriptionText.slice(0, 1200),
        tags: JSON.stringify(raw.tags.slice(0, 10)),
        matchScore: score,
        matchReasons: JSON.stringify(reasons),
        contactName: contacts.contactName,
        contactRole: contacts.contactRole,
        contactEmail: contacts.contactEmail,
        contactEmailSource: contacts.contactEmailSource,
        contactEmailConfidence: contacts.contactEmailConfidence,
        allEmails: JSON.stringify(contacts.allEmails),
        contactWhatsapp: contacts.contactWhatsapp,
        allPhones: JSON.stringify(contacts.allPhones),
        contactLinkedin: contacts.contactLinkedin,
        contactTwitter: contacts.contactTwitter,
        status: "drafted",
        notes: "",
        postedAt: raw.postedAt || "",
        discoveredAt: nowIso,
      };

      await db.insert(jobs).values(jobRecord);
      savedJobs.push(jobRecord);

      // Prepare tailored email draft for every newly discovered job
      const generated = await generateOutreachDraft(user, jobRecord);
      const draftId = crypto.randomUUID();
      let draftStatus = "draft";
      let gmailDraftUid = "";

      if (profile.autoPushGmailDraft && contacts.contactEmail && user.smtpUser && user.smtpPass) {
        const pushRes = await pushDraftToGmailImap(user, {
          toEmail: contacts.contactEmail,
          subject: generated.subject,
          body: generated.body,
        });
        if (pushRes.ok) {
          draftStatus = "pushed_to_gmail";
          gmailDraftUid = pushRes.uid || "";
        }
      }

      await db.insert(emailDrafts).values({
        id: draftId,
        userId: user.id,
        jobId: jobId,
        toEmail: contacts.contactEmail,
        toName: contacts.contactName,
        subject: generated.subject,
        body: generated.body,
        status: draftStatus,
        gmailDraftUid,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      draftsCreated++;
    }

    const deliveries: Array<{ channel: string; status: string; detail: string }> = [];

    if (savedJobs.length > 0) {
      // WhatsApp notification
      if (profile.autoNotifyWhatsapp) {
        const msg = formatWhatsappDigest(savedJobs, profile.title);
        const waRes = await sendWhatsappMessage(user, msg);
        const status = waRes.ok ? "sent" : user.whatsappProvider === "none" ? "skipped" : "failed";
        deliveries.push({ channel: "whatsapp", status, detail: waRes.detail });
        await db.insert(deliveryLogs).values({
          id: crypto.randomUUID(),
          userId: user.id,
          scanRunId,
          channel: "whatsapp",
          status,
          recipient: user.whatsappNumber || "",
          message: waRes.detail,
          createdAt: new Date().toISOString(),
        });
      }

      // Email digest
      if (profile.autoNotifyEmail) {
        const targetEmail = user.notifyEmail || user.email;
        const digest = buildJobDigestEmail(savedJobs, profile.title);
        const emRes = await sendEmailViaUserOrPlatform(user, {
          to: targetEmail,
          subject: digest.subject,
          text: digest.text,
          html: digest.html,
        });
        const status = emRes.ok ? "sent" : !user.smtpUser && !process.env.RESEND_API_KEY ? "skipped" : "failed";
        deliveries.push({ channel: "email", status, detail: emRes.detail });
        await db.insert(deliveryLogs).values({
          id: crypto.randomUUID(),
          userId: user.id,
          scanRunId,
          channel: "email",
          status,
          recipient: targetEmail,
          message: emRes.detail,
          createdAt: new Date().toISOString(),
        });
      }

      // Google Sheets webhook sync
      if (profile.autoSyncSheets && user.sheetsWebhookUrl) {
        const shRes = await syncJobsToGoogleSheetsWebhook(user.sheetsWebhookUrl, savedJobs);
        const status = shRes.ok ? "sent" : "failed";
        deliveries.push({ channel: "google_sheets", status, detail: shRes.detail });
        await db.insert(deliveryLogs).values({
          id: crypto.randomUUID(),
          userId: user.id,
          scanRunId,
          channel: "google_sheets",
          status,
          recipient: "Google Sheets Webhook",
          message: shRes.detail,
          createdAt: new Date().toISOString(),
        });
      }
    }

    const completedAt = new Date().toISOString();
    await db
      .update(roleProfiles)
      .set({ lastRunAt: completedAt })
      .where(eq(roleProfiles.id, profile.id));

    const summary = `Scanned ${rawJobs.length} raw listings across ${sources.length} source(s); ${scored.length} matched (${minScore}%+); saved ${savedJobs.length} new job(s), enriched ${contactsEnriched} contact(s), prepared ${draftsCreated} email draft(s).`;

    await db
      .update(scanRuns)
      .set({
        status: "completed",
        jobsFound: scored.length,
        newJobsSaved: savedJobs.length,
        contactsEnriched,
        draftsCreated,
        summary,
        completedAt,
      })
      .where(eq(scanRuns.id, scanRunId));

    return {
      scanRunId,
      jobsFound: scored.length,
      newJobsSaved: savedJobs.length,
      contactsEnriched,
      draftsCreated,
      deliveries,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Scan pipeline error";
    await db
      .update(scanRuns)
      .set({
        status: "failed",
        summary: msg,
        completedAt: new Date().toISOString(),
      })
      .where(eq(scanRuns.id, scanRunId));
    throw err;
  }
}

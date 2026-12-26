import crypto from "crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { roleProfiles, users } from "@/db/schema";
import { getCurrentUser, sanitizeUser } from "@/lib/auth";
import { runRoleScanPipeline } from "@/lib/scraper/pipeline";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const roles = await db
    .select()
    .from(roleProfiles)
    .where(eq(roleProfiles.userId, user.id));

  return NextResponse.json({
    user: sanitizeUser(user),
    roles,
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as {
    // Candidate profile
    name?: string;
    headline?: string;
    yearsExperience?: string;
    skills?: string;
    availability?: string;
    expectedSalary?: string;
    resumeSummary?: string;
    portfolioUrl?: string;
    linkedinUrl?: string;
    // Job preferences
    desiredRole?: string;
    keywords?: string;
    excludeKeywords?: string;
    locations?: string;
    workMode?: string;
    employmentType?: string;
    experienceLevel?: string;
    companyStage?: string;
    minSalary?: string;
    sources?: string[];
    atsCompanies?: string;
    minMatchScore?: number;
    scheduleIntervalHours?: number;
    // Channels
    whatsappNumber?: string;
    whatsappProvider?: string;
    whatsappApiKey?: string;
    notifyEmail?: string;
    smtpUser?: string;
    smtpPass?: string;
    sheetsWebhookUrl?: string;
    autoNotifyWhatsapp?: boolean;
    autoNotifyEmail?: boolean;
    autoPushGmailDraft?: boolean;
    autoSyncSheets?: boolean;
    runInitialScan?: boolean;
  };

  const userUpdates: Partial<typeof users.$inferInsert> = {
    onboardingCompleted: 1,
  };
  if (typeof body.name === "string" && body.name.trim()) userUpdates.name = body.name.trim();
  if (typeof body.headline === "string") userUpdates.headline = body.headline.trim();
  if (typeof body.yearsExperience === "string") {
    userUpdates.yearsExperience = body.yearsExperience.trim();
  }
  if (typeof body.skills === "string") userUpdates.skills = body.skills.trim();
  if (typeof body.availability === "string") userUpdates.availability = body.availability.trim();
  if (typeof body.expectedSalary === "string") {
    userUpdates.expectedSalary = body.expectedSalary.trim();
  }
  if (typeof body.resumeSummary === "string") userUpdates.resumeSummary = body.resumeSummary.trim();
  if (typeof body.portfolioUrl === "string") userUpdates.portfolioUrl = body.portfolioUrl.trim();
  if (typeof body.linkedinUrl === "string") userUpdates.linkedinUrl = body.linkedinUrl.trim();
  if (typeof body.whatsappNumber === "string") {
    userUpdates.whatsappNumber = body.whatsappNumber.trim();
  }
  if (typeof body.whatsappProvider === "string") {
    userUpdates.whatsappProvider = body.whatsappProvider;
  }
  if (typeof body.whatsappApiKey === "string" && body.whatsappApiKey.trim()) {
    userUpdates.whatsappApiKey = body.whatsappApiKey.trim();
  }
  if (typeof body.notifyEmail === "string" && body.notifyEmail.trim()) {
    userUpdates.notifyEmail = body.notifyEmail.trim();
  }
  if (typeof body.smtpUser === "string") userUpdates.smtpUser = body.smtpUser.trim();
  if (typeof body.smtpPass === "string" && body.smtpPass.trim()) {
    userUpdates.smtpPass = body.smtpPass.trim();
  }
  if (typeof body.sheetsWebhookUrl === "string") {
    userUpdates.sheetsWebhookUrl = body.sheetsWebhookUrl.trim();
  }

  await db.update(users).set(userUpdates).where(eq(users.id, user.id));

  // Upsert primary role profile from onboarding preferences
  const roleTitle = (body.desiredRole || body.headline || "Full Stack Engineer").trim();
  const roleKeywords = (body.keywords || body.skills || roleTitle).trim();
  const workMode = body.workMode || "remote";
  const remoteOnly = workMode === "remote" ? 1 : 0;
  const sources =
    Array.isArray(body.sources) && body.sources.length > 0
      ? body.sources
      : ["linkedin", "naukri", "internshala", "wellfound", "web_search", "hn_hiring", "remoteok"];

  const existingRoles = await db
    .select()
    .from(roleProfiles)
    .where(eq(roleProfiles.userId, user.id));

  let primaryProfileId: string;
  let isProfileApproved = user.role === "admin" ? 1 : 0;

  if (existingRoles.length > 0) {
    primaryProfileId = existingRoles[0].id;
    isProfileApproved = existingRoles[0].adminApproved === 1 || user.role === "admin" ? 1 : 0;
    await db
      .update(roleProfiles)
      .set({
        title: roleTitle,
        keywords: roleKeywords,
        excludeKeywords: (body.excludeKeywords || "").trim(),
        locations: (body.locations || "Remote, Worldwide").trim(),
        remoteOnly,
        workMode,
        employmentType: body.employmentType || "full_time",
        experienceLevel: body.experienceLevel || "any",
        companyStage: body.companyStage || "any",
        minSalary: (body.minSalary || body.expectedSalary || "").trim(),
        sources: JSON.stringify(sources),
        atsCompanies: (body.atsCompanies || "linear, vercel, supabase, posthog").trim(),
        minMatchScore: typeof body.minMatchScore === "number" ? body.minMatchScore : 25,
        scheduleIntervalHours:
          typeof body.scheduleIntervalHours === "number" ? body.scheduleIntervalHours : 6,
        autoNotifyWhatsapp: body.autoNotifyWhatsapp === false ? 0 : 1,
        autoNotifyEmail: body.autoNotifyEmail === false ? 0 : 1,
        autoPushGmailDraft: body.autoPushGmailDraft ? 1 : 0,
        autoSyncSheets: body.autoSyncSheets === false ? 0 : 1,
        isActive: 1,
        adminApproved: isProfileApproved,
      })
      .where(eq(roleProfiles.id, primaryProfileId));
  } else {
    primaryProfileId = crypto.randomUUID();
    await db.insert(roleProfiles).values({
      id: primaryProfileId,
      userId: user.id,
      title: roleTitle,
      keywords: roleKeywords,
      excludeKeywords: (body.excludeKeywords || "").trim(),
      locations: (body.locations || "Remote, Worldwide").trim(),
      remoteOnly,
      workMode,
      employmentType: body.employmentType || "full_time",
      experienceLevel: body.experienceLevel || "any",
      companyStage: body.companyStage || "any",
      minSalary: (body.minSalary || body.expectedSalary || "").trim(),
      sources: JSON.stringify(sources),
      atsCompanies: (body.atsCompanies || "linear, vercel, supabase, posthog").trim(),
      minMatchScore: typeof body.minMatchScore === "number" ? body.minMatchScore : 25,
      scheduleIntervalHours:
        typeof body.scheduleIntervalHours === "number" ? body.scheduleIntervalHours : 6,
      autoNotifyWhatsapp: body.autoNotifyWhatsapp === false ? 0 : 1,
      autoNotifyEmail: body.autoNotifyEmail === false ? 0 : 1,
      autoPushGmailDraft: body.autoPushGmailDraft ? 1 : 0,
      autoSyncSheets: body.autoSyncSheets === false ? 0 : 1,
      isActive: 1,
      adminApproved: isProfileApproved,
      createdAt: new Date().toISOString(),
    });
  }

  const [updatedUser] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  const [updatedRole] = await db
    .select()
    .from(roleProfiles)
    .where(eq(roleProfiles.id, primaryProfileId))
    .limit(1);

  let scanResult = null;
  if (body.runInitialScan && isProfileApproved === 1 && updatedUser && updatedRole) {
    try {
      scanResult = await runRoleScanPipeline(updatedUser, updatedRole, "manual");
    } catch {
      scanResult = null;
    }
  }

  return NextResponse.json({
    ok: true,
    user: sanitizeUser(updatedUser),
    role: updatedRole,
    pendingApproval: isProfileApproved !== 1,
    scanResult,
  });
}

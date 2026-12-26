import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { deliveryLogs, emailDrafts, jobs, roleProfiles, scanRuns, users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const current = await getCurrentUser();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (current.role !== "admin") {
    return NextResponse.json({ error: "Forbidden — Admin access required." }, { status: 403 });
  }

  const [allUsers, allRoles, allJobs, allDrafts, recentRuns, recentDeliveries] = await Promise.all([
    db.select().from(users).orderBy(desc(users.createdAt)),
    db.select().from(roleProfiles),
    db.select().from(jobs),
    db.select().from(emailDrafts),
    db.select().from(scanRuns).orderBy(desc(scanRuns.startedAt)).limit(30),
    db.select().from(deliveryLogs).orderBy(desc(deliveryLogs.createdAt)).limit(40),
  ]);

  const userMap = new Map(allUsers.map((u) => [u.id, { name: u.name, email: u.email }]));

  const rolesByUser = new Map<string, number>();
  const activeRolesByUser = new Map<string, number>();
  for (const r of allRoles) {
    rolesByUser.set(r.userId, (rolesByUser.get(r.userId) ?? 0) + 1);
    if (r.isActive === 1) {
      activeRolesByUser.set(r.userId, (activeRolesByUser.get(r.userId) ?? 0) + 1);
    }
  }

  const jobsByUser = new Map<string, number>();
  let jobsWithEmail = 0;
  let jobsWithWhatsapp = 0;
  for (const j of allJobs) {
    jobsByUser.set(j.userId, (jobsByUser.get(j.userId) ?? 0) + 1);
    if (j.contactEmail) jobsWithEmail++;
    if (j.contactWhatsapp) jobsWithWhatsapp++;
  }

  const draftsByUser = new Map<string, number>();
  let draftsSent = 0;
  for (const d of allDrafts) {
    draftsByUser.set(d.userId, (draftsByUser.get(d.userId) ?? 0) + 1);
    if (d.status === "sent") draftsSent++;
  }

  const userRows = allUsers.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role ?? "user",
    headline: u.headline ?? "",
    onboardingCompleted: Boolean(u.onboardingCompleted),
    channels: {
      whatsapp: u.whatsappProvider && u.whatsappProvider !== "none" ? u.whatsappProvider : null,
      smtp: Boolean(u.smtpUser && u.smtpPass),
      sheets: Boolean(u.sheetsWebhookUrl),
    },
    counts: {
      roles: rolesByUser.get(u.id) ?? 0,
      activeRoles: activeRolesByUser.get(u.id) ?? 0,
      jobs: jobsByUser.get(u.id) ?? 0,
      drafts: draftsByUser.get(u.id) ?? 0,
    },
    createdAt: u.createdAt,
  }));

  const runsWithUser = recentRuns.map((r) => ({
    ...r,
    userName: userMap.get(r.userId)?.name || "Unknown",
    userEmail: userMap.get(r.userId)?.email || "",
  }));

  const deliveriesWithUser = recentDeliveries.map((d) => ({
    ...d,
    userName: userMap.get(d.userId)?.name || "Unknown",
    userEmail: userMap.get(d.userId)?.email || "",
  }));

  const roleProfilesWithUser = allRoles.map((r) => {
    let sourceCount = 0;
    try {
      const parsed = JSON.parse(r.sources);
      if (Array.isArray(parsed)) sourceCount = parsed.length;
    } catch {
      sourceCount = 0;
    }
    return {
      id: r.id,
      userId: r.userId,
      userName: userMap.get(r.userId)?.name || "Unknown",
      userEmail: userMap.get(r.userId)?.email || "",
      title: r.title,
      keywords: r.keywords,
      locations: r.locations ?? "",
      sourceCount,
      scheduleIntervalHours: r.scheduleIntervalHours ?? 6,
      isActive: r.isActive === 1,
      adminApproved: r.adminApproved === 1,
      lastRunAt: r.lastRunAt,
      createdAt: r.createdAt,
    };
  });

  return NextResponse.json({
    metrics: {
      totalUsers: allUsers.length,
      adminCount: allUsers.filter((u) => u.role === "admin").length,
      totalRoleAgents: allRoles.length,
      activeRoleAgents: allRoles.filter((r) => r.isActive === 1).length,
      approvedRoleAgents: allRoles.filter((r) => r.adminApproved === 1).length,
      pendingRoleAgents: allRoles.filter((r) => r.adminApproved !== 1).length,
      totalJobs: allJobs.length,
      jobsWithEmail,
      jobsWithWhatsapp,
      totalDrafts: allDrafts.length,
      draftsSent,
      totalScans: recentRuns.length,
      deliveriesSent: recentDeliveries.filter((d) => d.status === "sent").length,
      deliveriesFailed: recentDeliveries.filter((d) => d.status === "failed").length,
    },
    users: userRows,
    roleProfiles: roleProfilesWithUser,
    recentRuns: runsWithUser,
    recentDeliveries: deliveriesWithUser,
  });
}

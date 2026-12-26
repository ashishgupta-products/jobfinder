import { and, eq } from "drizzle-orm";
import { db, ensureDb } from "@/db";
import { roleProfiles, users } from "@/db/schema";
import { runRoleScanPipeline } from "./pipeline";

export async function executeDueScheduledScans() {
  await ensureDb();
  const activeProfiles = await db
    .select()
    .from(roleProfiles)
    .where(and(eq(roleProfiles.isActive, 1), eq(roleProfiles.adminApproved, 1)));

  const now = Date.now();
  const summary: Array<{ profileId: string; title: string; status: string; newJobs?: number }> = [];

  for (const profile of activeProfiles) {
    const intervalHours = profile.scheduleIntervalHours ?? 6;
    if (intervalHours <= 0) continue;

    if (profile.lastRunAt) {
      const elapsedMs = now - new Date(profile.lastRunAt).getTime();
      if (elapsedMs < intervalHours * 3600 * 1000) {
        summary.push({ profileId: profile.id, title: profile.title, status: "not_due" });
        continue;
      }
    }

    const [user] = await db.select().from(users).where(eq(users.id, profile.userId)).limit(1);
    if (!user) continue;

    try {
      const res = await runRoleScanPipeline(user, profile, "cron");
      summary.push({
        profileId: profile.id,
        title: profile.title,
        status: "ran",
        newJobs: res.newJobsSaved,
      });
    } catch {
      summary.push({ profileId: profile.id, title: profile.title, status: "error" });
    }
  }

  return summary;
}

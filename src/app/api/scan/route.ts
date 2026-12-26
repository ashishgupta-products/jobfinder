import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { roleProfiles } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { runRoleScanPipeline } from "@/lib/scraper/pipeline";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let roleProfileId: string | undefined;
  try {
    const body = (await req.json()) as { roleProfileId?: string };
    roleProfileId = body.roleProfileId;
  } catch {
    roleProfileId = undefined;
  }

  const profiles = roleProfileId
    ? await db
        .select()
        .from(roleProfiles)
        .where(and(eq(roleProfiles.id, roleProfileId), eq(roleProfiles.userId, user.id)))
    : await db
        .select()
        .from(roleProfiles)
        .where(and(eq(roleProfiles.userId, user.id), eq(roleProfiles.isActive, 1)));

  if (profiles.length === 0) {
    return NextResponse.json(
      { error: "No active role profiles found. Create a role profile first." },
      { status: 400 }
    );
  }

  const approvedProfiles = profiles.filter((p) => p.adminApproved === 1 || user.role === "admin");

  if (approvedProfiles.length === 0) {
    return NextResponse.json(
      {
        error:
          "This role profile is awaiting Admin Approval before querying job boards (helps manage server load). An admin can approve it in the Admin Panel.",
        pendingApproval: true,
      },
      { status: 403 }
    );
  }

  const results = [];
  for (const profile of approvedProfiles) {
    const res = await runRoleScanPipeline(user, profile, "manual");
    results.push({ roleProfileId: profile.id, title: profile.title, ...res });
  }

  const skippedCount = profiles.length - approvedProfiles.length;
  return NextResponse.json({ results, skippedUnapproved: skippedCount });
}

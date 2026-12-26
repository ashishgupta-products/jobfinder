import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { jobs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { generateJobsCsv, syncJobsToGoogleSheetsWebhook } from "@/lib/notifications/sheets";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select()
    .from(jobs)
    .where(eq(jobs.userId, user.id))
    .orderBy(desc(jobs.discoveredAt));

  const csv = generateJobsCsv(rows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="jobfinder-export-${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
    },
  });
}

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select()
    .from(jobs)
    .where(eq(jobs.userId, user.id))
    .orderBy(desc(jobs.discoveredAt))
    .limit(100);

  const res = await syncJobsToGoogleSheetsWebhook(user.sheetsWebhookUrl, rows);
  return NextResponse.json(res, { status: res.ok ? 200 : 400 });
}

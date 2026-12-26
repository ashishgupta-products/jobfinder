import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { deliveryLogs, scanRuns } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [runs, logs] = await Promise.all([
    db
      .select()
      .from(scanRuns)
      .where(eq(scanRuns.userId, user.id))
      .orderBy(desc(scanRuns.startedAt))
      .limit(20),
    db
      .select()
      .from(deliveryLogs)
      .where(eq(deliveryLogs.userId, user.id))
      .orderBy(desc(deliveryLogs.createdAt))
      .limit(30),
  ]);

  return NextResponse.json({ runs, logs });
}

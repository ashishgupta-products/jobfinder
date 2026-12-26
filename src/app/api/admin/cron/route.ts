import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { executeDueScheduledScans } from "@/lib/scraper/scheduler";

export async function POST() {
  const current = await getCurrentUser();
  if (!current) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (current.role !== "admin") {
    return NextResponse.json({ error: "Forbidden — Admin access required." }, { status: 403 });
  }

  const summary = await executeDueScheduledScans();
  return NextResponse.json({ ok: true, processed: summary.length, summary });
}

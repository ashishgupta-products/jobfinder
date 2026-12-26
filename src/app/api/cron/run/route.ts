import { NextResponse } from "next/server";
import { executeDueScheduledScans } from "@/lib/scraper/scheduler";

function isAuthorizedCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return process.env.NODE_ENV !== "production";
  }
  const authHeader = req.headers.get("authorization") || "";
  const customHeader = req.headers.get("x-cron-secret") || "";
  return authHeader === `Bearer ${secret}` || customHeader === secret;
}

export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const summary = await executeDueScheduledScans();
  return NextResponse.json({ ok: true, processed: summary.length, summary });
}

export async function POST(req: Request) {
  return GET(req);
}

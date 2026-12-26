import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { jobs } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const status = url.searchParams.get("status") || "all";
  const hasContact = url.searchParams.get("hasContact") === "true";
  const hasWhatsapp = url.searchParams.get("hasWhatsapp") === "true";

  const rows = await db
    .select()
    .from(jobs)
    .where(eq(jobs.userId, user.id))
    .orderBy(desc(jobs.matchScore), desc(jobs.discoveredAt));

  const filtered = rows.filter((j) => {
    if (status !== "all" && j.status !== status) return false;
    if (hasContact && !j.contactEmail && !j.contactWhatsapp) return false;
    if (hasWhatsapp && !j.contactWhatsapp) return false;
    if (q) {
      const hay = `${j.title} ${j.company} ${j.location} ${j.contactName} ${j.contactEmail} ${j.source}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return NextResponse.json({ jobs: filtered });
}

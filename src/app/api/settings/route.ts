import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser, sanitizeUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ user: sanitizeUser(user) });
}

export async function PUT(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as {
    name?: string;
    headline?: string;
    yearsExperience?: string;
    skills?: string;
    availability?: string;
    expectedSalary?: string;
    resumeSummary?: string;
    portfolioUrl?: string;
    linkedinUrl?: string;
    whatsappNumber?: string;
    whatsappProvider?: string;
    whatsappApiKey?: string;
    whatsappExtra?: string;
    smtpHost?: string;
    smtpPort?: number;
    smtpUser?: string;
    smtpPass?: string;
    notifyEmail?: string;
    sheetsWebhookUrl?: string;
    aiProvider?: string;
    aiApiKey?: string;
  };

  const updates: Partial<typeof users.$inferInsert> = {};
  if (typeof body.name === "string" && body.name.trim()) updates.name = body.name.trim();
  if (typeof body.headline === "string") updates.headline = body.headline.trim();
  if (typeof body.yearsExperience === "string") updates.yearsExperience = body.yearsExperience.trim();
  if (typeof body.skills === "string") updates.skills = body.skills.trim();
  if (typeof body.availability === "string") updates.availability = body.availability.trim();
  if (typeof body.expectedSalary === "string") updates.expectedSalary = body.expectedSalary.trim();
  if (typeof body.resumeSummary === "string") updates.resumeSummary = body.resumeSummary.trim();
  if (typeof body.portfolioUrl === "string") updates.portfolioUrl = body.portfolioUrl.trim();
  if (typeof body.linkedinUrl === "string") updates.linkedinUrl = body.linkedinUrl.trim();
  if (typeof body.whatsappNumber === "string") updates.whatsappNumber = body.whatsappNumber.trim();
  if (typeof body.whatsappProvider === "string") updates.whatsappProvider = body.whatsappProvider;
  if (typeof body.whatsappApiKey === "string" && body.whatsappApiKey.trim()) {
    updates.whatsappApiKey = body.whatsappApiKey.trim();
  }
  if (typeof body.whatsappExtra === "string") updates.whatsappExtra = body.whatsappExtra;
  if (typeof body.smtpHost === "string" && body.smtpHost.trim()) updates.smtpHost = body.smtpHost.trim();
  if (typeof body.smtpPort === "number" && body.smtpPort > 0) updates.smtpPort = body.smtpPort;
  if (typeof body.smtpUser === "string") updates.smtpUser = body.smtpUser.trim();
  if (typeof body.smtpPass === "string" && body.smtpPass.trim()) {
    updates.smtpPass = body.smtpPass.trim();
  }
  if (typeof body.notifyEmail === "string") updates.notifyEmail = body.notifyEmail.trim();
  if (typeof body.sheetsWebhookUrl === "string") updates.sheetsWebhookUrl = body.sheetsWebhookUrl.trim();
  if (typeof body.aiProvider === "string") updates.aiProvider = body.aiProvider;
  if (typeof body.aiApiKey === "string" && body.aiApiKey.trim()) {
    updates.aiApiKey = body.aiApiKey.trim();
  }

  await db.update(users).set(updates).where(eq(users.id, user.id));
  const [updated] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  return NextResponse.json({ user: sanitizeUser(updated) });
}

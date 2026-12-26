import crypto from "crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, ensureDb } from "@/db";
import { roleProfiles, users } from "@/db/schema";
import { hashPassword, sanitizeUser, setSessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    await ensureDb();
    const body = (await req.json()) as {
      name?: string;
      email?: string;
      password?: string;
      headline?: string;
    };

    const name = (body.name || "").trim();
    const email = (body.email || "").trim().toLowerCase();
    const password = body.password || "";

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: "Name, valid email, and password (min 6 chars) are required." },
        { status: 400 }
      );
    }

    const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing) {
      return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
    }

    const existingUsers = await db.select({ id: users.id }).from(users).limit(1);
    const adminEmails = (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const assignedRole =
      existingUsers.length === 0 || adminEmails.includes(email) ? "admin" : "user";

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    await db.insert(users).values({
      id: userId,
      name,
      email,
      passwordHash,
      role: assignedRole,
      headline: (body.headline || "").trim(),
      notifyEmail: email,
      createdAt: now,
    });

    // Seed one starter role profile so new users can scan immediately
    await db.insert(roleProfiles).values({
      id: crypto.randomUUID(),
      userId,
      title: "Full Stack Engineer",
      keywords: "TypeScript, React, Next.js, Node.js, Full Stack",
      excludeKeywords: "unpaid",
      locations: "Remote, Worldwide",
      remoteOnly: 1,
      sources: JSON.stringify([
        "linkedin",
        "naukri",
        "internshala",
        "wellfound",
        "web_search",
        "hn_hiring",
        "remoteok",
      ]),
      atsCompanies: "linear, vercel, supabase, posthog",
      minMatchScore: 25,
      scheduleIntervalHours: 6,
      autoNotifyWhatsapp: 1,
      autoNotifyEmail: 1,
      autoPushGmailDraft: 0,
      autoSyncSheets: 1,
      isActive: 1,
      adminApproved: assignedRole === "admin" ? 1 : 0,
      createdAt: now,
    });

    await setSessionCookie(userId, email);
    const [created] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    return NextResponse.json({ user: sanitizeUser(created) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}

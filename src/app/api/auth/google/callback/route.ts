import crypto from "crypto";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db, ensureDb } from "@/db";
import { roleProfiles, users } from "@/db/schema";
import { getAppOrigin, isGoogleOAuthConfigured, setSessionCookie } from "@/lib/auth";

const STATE_COOKIE = "jf_oauth_state";

export async function GET(req: Request) {
  const origin = getAppOrigin(req);
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  if (oauthError) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(`Google sign-in cancelled (${oauthError}).`)}`
    );
  }

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("Google Auth is not configured.")}`
    );
  }

  const cookieStore = await cookies();
  const savedState = cookieStore.get(STATE_COOKIE)?.value;
  cookieStore.delete(STATE_COOKIE);

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("Invalid OAuth state. Please try again.")}`
    );
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!.trim(),
        client_secret: process.env.GOOGLE_CLIENT_SECRET!.trim(),
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent("Failed to exchange Google auth code.")}`
      );
    }

    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent("Missing Google access token.")}`
      );
    }

    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });

    if (!profileRes.ok) {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent("Could not fetch Google profile.")}`
      );
    }

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    const email = (profile.email || "").trim().toLowerCase();
    if (!email || !profile.email_verified) {
      return NextResponse.redirect(
        `${origin}/login?error=${encodeURIComponent("Google account email is not verified.")}`
      );
    }

    await ensureDb();
    const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);

    if (existing) {
      await db
        .update(users)
        .set({
          googleId: profile.sub || existing.googleId,
          avatarUrl: profile.picture || existing.avatarUrl,
          name: existing.name || profile.name || email.split("@")[0],
        })
        .where(eq(users.id, existing.id));

      await setSessionCookie(existing.id, existing.email);
      return NextResponse.redirect(
        `${origin}${existing.onboardingCompleted ? "/dashboard" : "/dashboard/onboarding"}`
      );
    }

    const existingUsers = await db.select({ id: users.id }).from(users).limit(1);
    const adminEmails = (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const assignedRole =
      existingUsers.length === 0 || adminEmails.includes(email) ? "admin" : "user";

    const userId = crypto.randomUUID();
    const now = new Date().toISOString();
    const displayName = (profile.name || email.split("@")[0]).trim();

    await db.insert(users).values({
      id: userId,
      name: displayName,
      email,
      passwordHash: "",
      role: assignedRole,
      googleId: profile.sub || "",
      avatarUrl: profile.picture || "",
      authProvider: "google",
      notifyEmail: email,
      createdAt: now,
    });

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
    return NextResponse.redirect(`${origin}/dashboard/onboarding`);
  } catch {
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent("Google authentication failed.")}`
    );
  }
}

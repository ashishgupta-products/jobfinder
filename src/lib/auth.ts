import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db, ensureDb } from "@/db";
import { users, type UserRow } from "@/db/schema";

const SESSION_COOKIE = "jf_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET || "dev-jobfinder-radar-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(payload: { userId: string; email: string }): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: string; email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (typeof payload.userId === "string" && typeof payload.email === "string") {
      return { userId: payload.userId, email: payload.email };
    }
    return null;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string, email: string): Promise<void> {
  const token = await signSessionToken({ userId, email });
  const cookieStore = await cookies();
  const hdrs = await headers();
  const proto = hdrs.get("x-forwarded-proto") || "";
  const isHttps = proto.includes("https") || process.env.COOKIE_SECURE === "true";

  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export async function getCurrentUser(): Promise<UserRow | null> {
  await ensureDb();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const verified = await verifySessionToken(token);
  if (!verified) return null;

  const [user] = await db.select().from(users).where(eq(users.id, verified.userId)).limit(1);
  return user ?? null;
}

export async function requireAdmin(): Promise<UserRow | null> {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return null;
  return user;
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim());
}

export function getAppOrigin(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  const forwardedHost = req.headers.get("x-forwarded-host");
  const forwardedProto = req.headers.get("x-forwarded-proto") || "https";
  if (forwardedHost) {
    return `${forwardedProto.split(",")[0].trim()}://${forwardedHost.split(",")[0].trim()}`;
  }
  return new URL(req.url).origin;
}

export function sanitizeUser(user: UserRow) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role ?? "user",
    avatarUrl: user.avatarUrl ?? "",
    authProvider: user.authProvider ?? "email",
    headline: user.headline ?? "",
    yearsExperience: user.yearsExperience ?? "",
    skills: user.skills ?? "",
    availability: user.availability ?? "",
    expectedSalary: user.expectedSalary ?? "",
    resumeSummary: user.resumeSummary ?? "",
    portfolioUrl: user.portfolioUrl ?? "",
    linkedinUrl: user.linkedinUrl ?? "",
    whatsappNumber: user.whatsappNumber ?? "",
    whatsappProvider: user.whatsappProvider ?? "none",
    hasWhatsappApiKey: Boolean(user.whatsappApiKey),
    whatsappExtra: user.whatsappExtra ?? "{}",
    smtpHost: user.smtpHost ?? "smtp.gmail.com",
    smtpPort: user.smtpPort ?? 465,
    smtpUser: user.smtpUser ?? "",
    hasSmtpPass: Boolean(user.smtpPass),
    notifyEmail: user.notifyEmail ?? user.email,
    sheetsWebhookUrl: user.sheetsWebhookUrl ?? "",
    aiProvider: user.aiProvider ?? "template",
    hasAiApiKey: Boolean(user.aiApiKey),
    onboardingCompleted: Boolean(user.onboardingCompleted),
    createdAt: user.createdAt,
  };
}

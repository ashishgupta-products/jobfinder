import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import fs from "fs";
import path from "path";
import * as schema from "./schema";

const dbUrl = process.env.DATABASE_URL || "file:./data/jobfinder.db";

if (dbUrl.startsWith("file:")) {
  const filePath = dbUrl.replace(/^file:/, "");
  const dir = path.dirname(path.resolve(process.cwd(), filePath));
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const SCHEMA_VERSION = 5;

const globalForDb = globalThis as unknown as {
  libsqlClient?: Client;
  schemaInitialized?: Promise<void>;
  schemaVersion?: number;
};

export const client =
  globalForDb.libsqlClient ??
  createClient({
    url: dbUrl,
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.libsqlClient = client;
}

export const db = drizzle(client, { schema });

const INIT_STATEMENTS = [
  `PRAGMA foreign_keys = ON;`,
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'user',
    google_id TEXT DEFAULT '',
    avatar_url TEXT DEFAULT '',
    auth_provider TEXT DEFAULT 'email',
    headline TEXT DEFAULT '',
    years_experience TEXT DEFAULT '',
    skills TEXT DEFAULT '',
    availability TEXT DEFAULT '',
    expected_salary TEXT DEFAULT '',
    resume_summary TEXT DEFAULT '',
    portfolio_url TEXT DEFAULT '',
    linkedin_url TEXT DEFAULT '',
    whatsapp_number TEXT DEFAULT '',
    whatsapp_provider TEXT DEFAULT 'none',
    whatsapp_api_key TEXT DEFAULT '',
    whatsapp_extra TEXT DEFAULT '{}',
    smtp_host TEXT DEFAULT 'smtp.gmail.com',
    smtp_port INTEGER DEFAULT 465,
    smtp_user TEXT DEFAULT '',
    smtp_pass TEXT DEFAULT '',
    notify_email TEXT DEFAULT '',
    sheets_webhook_url TEXT DEFAULT '',
    ai_provider TEXT DEFAULT 'template',
    ai_api_key TEXT DEFAULT '',
    onboarding_completed INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS role_profiles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    keywords TEXT NOT NULL,
    exclude_keywords TEXT DEFAULT '',
    locations TEXT DEFAULT 'Remote, Worldwide',
    remote_only INTEGER DEFAULT 1,
    work_mode TEXT DEFAULT 'remote',
    employment_type TEXT DEFAULT 'full_time',
    experience_level TEXT DEFAULT 'any',
    company_stage TEXT DEFAULT 'any',
    min_salary TEXT DEFAULT '',
    sources TEXT NOT NULL,
    ats_companies TEXT DEFAULT '',
    min_match_score INTEGER DEFAULT 30,
    schedule_interval_hours INTEGER DEFAULT 6,
    auto_notify_whatsapp INTEGER DEFAULT 1,
    auto_notify_email INTEGER DEFAULT 1,
    auto_push_gmail_draft INTEGER DEFAULT 0,
    auto_sync_sheets INTEGER DEFAULT 1,
    is_active INTEGER DEFAULT 1,
    admin_approved INTEGER DEFAULT 0,
    last_run_at TEXT,
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_profile_id TEXT REFERENCES role_profiles(id) ON DELETE SET NULL,
    external_key TEXT NOT NULL,
    title TEXT NOT NULL,
    company TEXT NOT NULL,
    company_domain TEXT DEFAULT '',
    company_url TEXT DEFAULT '',
    location TEXT DEFAULT '',
    remote INTEGER DEFAULT 0,
    salary TEXT DEFAULT '',
    source TEXT NOT NULL,
    apply_url TEXT NOT NULL,
    description_snippet TEXT DEFAULT '',
    tags TEXT DEFAULT '[]',
    match_score INTEGER DEFAULT 0,
    match_reasons TEXT DEFAULT '[]',
    contact_name TEXT DEFAULT '',
    contact_role TEXT DEFAULT '',
    contact_email TEXT DEFAULT '',
    contact_email_source TEXT DEFAULT 'none',
    contact_email_confidence INTEGER DEFAULT 0,
    all_emails TEXT DEFAULT '[]',
    contact_whatsapp TEXT DEFAULT '',
    all_phones TEXT DEFAULT '[]',
    contact_linkedin TEXT DEFAULT '',
    contact_twitter TEXT DEFAULT '',
    status TEXT DEFAULT 'new',
    notes TEXT DEFAULT '',
    posted_at TEXT DEFAULT '',
    discovered_at TEXT NOT NULL
  );`,
  `CREATE UNIQUE INDEX IF NOT EXISTS jobs_user_external_idx ON jobs(user_id, external_key);`,
  `CREATE TABLE IF NOT EXISTS email_drafts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    to_email TEXT DEFAULT '',
    to_name TEXT DEFAULT '',
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT DEFAULT 'draft',
    gmail_draft_uid TEXT DEFAULT '',
    sent_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS scan_runs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_profile_id TEXT REFERENCES role_profiles(id) ON DELETE SET NULL,
    trigger_type TEXT NOT NULL,
    status TEXT NOT NULL,
    jobs_found INTEGER DEFAULT 0,
    new_jobs_saved INTEGER DEFAULT 0,
    contacts_enriched INTEGER DEFAULT 0,
    drafts_created INTEGER DEFAULT 0,
    summary TEXT DEFAULT '',
    started_at TEXT NOT NULL,
    completed_at TEXT
  );`,
  `CREATE TABLE IF NOT EXISTS delivery_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scan_run_id TEXT REFERENCES scan_runs(id) ON DELETE SET NULL,
    channel TEXT NOT NULL,
    status TEXT NOT NULL,
    recipient TEXT DEFAULT '',
    message TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );`,
];

const MIGRATION_STATEMENTS = [
  `ALTER TABLE users ADD COLUMN years_experience TEXT DEFAULT '';`,
  `ALTER TABLE users ADD COLUMN skills TEXT DEFAULT '';`,
  `ALTER TABLE users ADD COLUMN availability TEXT DEFAULT '';`,
  `ALTER TABLE users ADD COLUMN expected_salary TEXT DEFAULT '';`,
  `ALTER TABLE users ADD COLUMN onboarding_completed INTEGER DEFAULT 0;`,
  `ALTER TABLE role_profiles ADD COLUMN work_mode TEXT DEFAULT 'remote';`,
  `ALTER TABLE role_profiles ADD COLUMN employment_type TEXT DEFAULT 'full_time';`,
  `ALTER TABLE role_profiles ADD COLUMN experience_level TEXT DEFAULT 'any';`,
  `ALTER TABLE role_profiles ADD COLUMN company_stage TEXT DEFAULT 'any';`,
  `ALTER TABLE role_profiles ADD COLUMN min_salary TEXT DEFAULT '';`,
  `ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user';`,
  `ALTER TABLE users ADD COLUMN google_id TEXT DEFAULT '';`,
  `ALTER TABLE users ADD COLUMN avatar_url TEXT DEFAULT '';`,
  `ALTER TABLE users ADD COLUMN auth_provider TEXT DEFAULT 'email';`,
  `ALTER TABLE role_profiles ADD COLUMN admin_approved INTEGER DEFAULT 0;`,
];

export async function ensureDb(): Promise<void> {
  if (!globalForDb.schemaInitialized || globalForDb.schemaVersion !== SCHEMA_VERSION) {
    globalForDb.schemaVersion = SCHEMA_VERSION;
    globalForDb.schemaInitialized = (async () => {
      for (const sql of INIT_STATEMENTS) {
        await client.execute(sql);
      }
      for (const sql of MIGRATION_STATEMENTS) {
        try {
          await client.execute(sql);
        } catch {
          // Column already exists
        }
      }
      // Bootstrap: ensure the earliest registered user is admin if no admin exists yet
      try {
        const adminCheck = await client.execute(
          `SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'`
        );
        const cnt = Number((adminCheck.rows[0] as { cnt?: number })?.cnt ?? 0);
        if (cnt === 0) {
          await client.execute(
            `UPDATE users SET role = 'admin' WHERE id = (SELECT id FROM users ORDER BY created_at ASC LIMIT 1)`
          );
        }
        // Ensure admin-owned role profiles are approved automatically
        await client.execute(
          `UPDATE role_profiles SET admin_approved = 1 WHERE user_id IN (SELECT id FROM users WHERE role = 'admin')`
        );
      } catch {
        // Ignore if table empty
      }
    })();
  }
  await globalForDb.schemaInitialized;
}

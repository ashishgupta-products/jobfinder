import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";

const SCHEMA_VERSION = 6;

const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
  schemaInitialized?: Promise<void>;
  schemaVersion?: number;
};

function createPool(): Pool {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL (or POSTGRES_URL) is not set. Add your Neon PostgreSQL connection string to environment variables."
    );
  }
  const needsSsl =
    !connectionString.includes("localhost") && !connectionString.includes("127.0.0.1");
  return new Pool({
    connectionString,
    ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    max: 5,
  });
}

export const pool: Pool =
  globalForDb.pgPool ??
  (connectionString ? createPool() : (null as unknown as Pool));

if (process.env.NODE_ENV !== "production" && pool) {
  globalForDb.pgPool = pool;
}

export const db = drizzle(pool, { schema });

const INIT_STATEMENTS = [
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

export async function ensureDb(): Promise<void> {
  if (!pool) {
    throw new Error(
      "DATABASE_URL (or POSTGRES_URL) is not set. Add your Neon PostgreSQL connection string."
    );
  }
  if (!globalForDb.schemaInitialized || globalForDb.schemaVersion !== SCHEMA_VERSION) {
    globalForDb.schemaVersion = SCHEMA_VERSION;
    globalForDb.schemaInitialized = (async () => {
      for (const sql of INIT_STATEMENTS) {
        await pool.query(sql);
      }
      try {
        const adminCheck = await pool.query(
          `SELECT COUNT(id)::int AS cnt FROM users WHERE role = 'admin'`
        );
        const cnt = Number(adminCheck.rows[0]?.cnt ?? 0);
        if (cnt === 0) {
          await pool.query(
            `UPDATE users SET role = 'admin' WHERE id = (SELECT id FROM users ORDER BY created_at ASC LIMIT 1)`
          );
        }
        await pool.query(
          `UPDATE role_profiles SET admin_approved = 1 WHERE user_id IN (SELECT id FROM users WHERE role = 'admin')`
        );
      } catch {
        // Ignore if table empty
      }
    })();
  }
  await globalForDb.schemaInitialized;
}

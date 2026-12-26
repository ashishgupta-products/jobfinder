import { sqliteTable, text, integer, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").default("user"),
  googleId: text("google_id").default(""),
  avatarUrl: text("avatar_url").default(""),
  authProvider: text("auth_provider").default("email"),
  headline: text("headline").default(""),
  yearsExperience: text("years_experience").default(""),
  skills: text("skills").default(""),
  availability: text("availability").default(""),
  expectedSalary: text("expected_salary").default(""),
  resumeSummary: text("resume_summary").default(""),
  portfolioUrl: text("portfolio_url").default(""),
  linkedinUrl: text("linkedin_url").default(""),
  whatsappNumber: text("whatsapp_number").default(""),
  whatsappProvider: text("whatsapp_provider").default("none"),
  whatsappApiKey: text("whatsapp_api_key").default(""),
  whatsappExtra: text("whatsapp_extra").default("{}"),
  smtpHost: text("smtp_host").default("smtp.gmail.com"),
  smtpPort: integer("smtp_port").default(465),
  smtpUser: text("smtp_user").default(""),
  smtpPass: text("smtp_pass").default(""),
  notifyEmail: text("notify_email").default(""),
  sheetsWebhookUrl: text("sheets_webhook_url").default(""),
  aiProvider: text("ai_provider").default("template"),
  aiApiKey: text("ai_api_key").default(""),
  onboardingCompleted: integer("onboarding_completed").default(0),
  createdAt: text("created_at").notNull(),
});

export const roleProfiles = sqliteTable("role_profiles", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  keywords: text("keywords").notNull(),
  excludeKeywords: text("exclude_keywords").default(""),
  locations: text("locations").default("Remote, Worldwide"),
  remoteOnly: integer("remote_only").default(1),
  workMode: text("work_mode").default("remote"),
  employmentType: text("employment_type").default("full_time"),
  experienceLevel: text("experience_level").default("any"),
  companyStage: text("company_stage").default("any"),
  minSalary: text("min_salary").default(""),
  sources: text("sources").notNull(),
  atsCompanies: text("ats_companies").default(""),
  minMatchScore: integer("min_match_score").default(30),
  scheduleIntervalHours: integer("schedule_interval_hours").default(6),
  autoNotifyWhatsapp: integer("auto_notify_whatsapp").default(1),
  autoNotifyEmail: integer("auto_notify_email").default(1),
  autoPushGmailDraft: integer("auto_push_gmail_draft").default(0),
  autoSyncSheets: integer("auto_sync_sheets").default(1),
  isActive: integer("is_active").default(1),
  adminApproved: integer("admin_approved").default(0),
  lastRunAt: text("last_run_at"),
  createdAt: text("created_at").notNull(),
});

export const jobs = sqliteTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleProfileId: text("role_profile_id").references(() => roleProfiles.id, {
      onDelete: "set null",
    }),
    externalKey: text("external_key").notNull(),
    title: text("title").notNull(),
    company: text("company").notNull(),
    companyDomain: text("company_domain").default(""),
    companyUrl: text("company_url").default(""),
    location: text("location").default(""),
    remote: integer("remote").default(0),
    salary: text("salary").default(""),
    source: text("source").notNull(),
    applyUrl: text("apply_url").notNull(),
    descriptionSnippet: text("description_snippet").default(""),
    tags: text("tags").default("[]"),
    matchScore: integer("match_score").default(0),
    matchReasons: text("match_reasons").default("[]"),
    contactName: text("contact_name").default(""),
    contactRole: text("contact_role").default(""),
    contactEmail: text("contact_email").default(""),
    contactEmailSource: text("contact_email_source").default("none"),
    contactEmailConfidence: integer("contact_email_confidence").default(0),
    allEmails: text("all_emails").default("[]"),
    contactWhatsapp: text("contact_whatsapp").default(""),
    allPhones: text("all_phones").default("[]"),
    contactLinkedin: text("contact_linkedin").default(""),
    contactTwitter: text("contact_twitter").default(""),
    status: text("status").default("new"),
    notes: text("notes").default(""),
    postedAt: text("posted_at").default(""),
    discoveredAt: text("discovered_at").notNull(),
  },
  (table) => [uniqueIndex("jobs_user_external_idx").on(table.userId, table.externalKey)]
);

export const emailDrafts = sqliteTable("email_drafts", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  jobId: text("job_id")
    .notNull()
    .references(() => jobs.id, { onDelete: "cascade" }),
  toEmail: text("to_email").default(""),
  toName: text("to_name").default(""),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  status: text("status").default("draft"),
  gmailDraftUid: text("gmail_draft_uid").default(""),
  sentAt: text("sent_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const scanRuns = sqliteTable("scan_runs", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  roleProfileId: text("role_profile_id").references(() => roleProfiles.id, {
    onDelete: "set null",
  }),
  triggerType: text("trigger_type").notNull(),
  status: text("status").notNull(),
  jobsFound: integer("jobs_found").default(0),
  newJobsSaved: integer("new_jobs_saved").default(0),
  contactsEnriched: integer("contacts_enriched").default(0),
  draftsCreated: integer("drafts_created").default(0),
  summary: text("summary").default(""),
  startedAt: text("started_at").notNull(),
  completedAt: text("completed_at"),
});

export const deliveryLogs = sqliteTable("delivery_logs", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  scanRunId: text("scan_run_id").references(() => scanRuns.id, {
    onDelete: "set null",
  }),
  channel: text("channel").notNull(),
  status: text("status").notNull(),
  recipient: text("recipient").default(""),
  message: text("message").default(""),
  createdAt: text("created_at").notNull(),
});

export type UserRow = typeof users.$inferSelect;
export type RoleProfileRow = typeof roleProfiles.$inferSelect;
export type JobRow = typeof jobs.$inferSelect;
export type EmailDraftRow = typeof emailDrafts.$inferSelect;
export type ScanRunRow = typeof scanRuns.$inferSelect;
export type DeliveryLogRow = typeof deliveryLogs.$inferSelect;

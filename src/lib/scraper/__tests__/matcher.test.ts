import { describe, expect, it } from "vitest";
import { scoreJobMatch } from "../matcher";
import type { RoleProfileRow } from "@/db/schema";
import type { RawJobListing } from "../types";

const baseProfile: RoleProfileRow = {
  id: "r1",
  userId: "u1",
  title: "Full Stack Engineer",
  keywords: "React, TypeScript, Next.js, Node.js",
  excludeKeywords: "intern, unpaid",
  locations: "Remote, India",
  remoteOnly: 1,
  workMode: "remote",
  employmentType: "full_time",
  experienceLevel: "any",
  companyStage: "any",
  minSalary: "",
  sources: '["remoteok"]',
  atsCompanies: "",
  minMatchScore: 30,
  scheduleIntervalHours: 6,
  autoNotifyWhatsapp: 1,
  autoNotifyEmail: 1,
  autoPushGmailDraft: 0,
  autoSyncSheets: 1,
  isActive: 1,
  adminApproved: 1,
  lastRunAt: null,
  createdAt: "2026-01-01T00:00:00Z",
};

describe("scoreJobMatch", () => {
  it("gives high score when title, skills, and remote match", () => {
    const job: RawJobListing = {
      externalKey: "k1",
      title: "Senior Full Stack Engineer",
      company: "Acme",
      location: "Remote",
      remote: true,
      source: "RemoteOK",
      applyUrl: "https://acme.com/jobs/1",
      descriptionText: "We build with TypeScript, React, Next.js, and Node.js.",
      tags: ["react", "typescript"],
    };

    const res = scoreJobMatch(job, baseProfile);
    expect(res.excluded).toBe(false);
    expect(res.score).toBeGreaterThanOrEqual(80);
  });

  it("excludes jobs matching excludeKeywords in title", () => {
    const job: RawJobListing = {
      externalKey: "k2",
      title: "Full Stack Intern",
      company: "Acme",
      location: "Remote",
      remote: true,
      source: "RemoteOK",
      applyUrl: "https://acme.com/jobs/2",
      descriptionText: "React and TypeScript",
      tags: [],
    };

    const res = scoreJobMatch(job, baseProfile);
    expect(res.excluded).toBe(true);
    expect(res.score).toBe(0);
  });
});

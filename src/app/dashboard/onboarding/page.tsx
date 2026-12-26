"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { ALL_JOB_SOURCES, DEFAULT_JOB_SOURCES, type JobSourceId } from "@/lib/scraper/types";
import { ResumeDropzone, type ParsedResumeData } from "@/components/ResumeDropzone";
import { RoleTitleSelect } from "@/components/RoleTitleSelect";

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [yearsExperience, setYearsExperience] = useState("2-4");
  const [skills, setSkills] = useState("");
  const [availability, setAvailability] = useState("Immediate");
  const [expectedSalary, setExpectedSalary] = useState("");
  const [resumeSummary, setResumeSummary] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");

  const [desiredRole, setDesiredRole] = useState("");
  const [keywords, setKeywords] = useState("");
  const [excludeKeywords, setExcludeKeywords] = useState("unpaid");
  const [workMode, setWorkMode] = useState("remote");
  const [locations, setLocations] = useState("Remote, Worldwide, India");
  const [employmentType, setEmploymentType] = useState("full_time");
  const [experienceLevel, setExperienceLevel] = useState("mid");
  const [companyStage, setCompanyStage] = useState("startup");
  const [atsCompanies, setAtsCompanies] = useState("linear, vercel, supabase, posthog");
  const [selectedSources, setSelectedSources] = useState<JobSourceId[]>(DEFAULT_JOB_SOURCES);
  const [scheduleIntervalHours, setScheduleIntervalHours] = useState(6);

  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [whatsappProvider, setWhatsappProvider] = useState("none");
  const [whatsappApiKey, setWhatsappApiKey] = useState("");
  const [notifyEmail, setNotifyEmail] = useState("");
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [sheetsWebhookUrl, setSheetsWebhookUrl] = useState("");
  const [autoNotifyWhatsapp, setAutoNotifyWhatsapp] = useState(true);
  const [autoNotifyEmail, setAutoNotifyEmail] = useState(true);
  const [autoPushGmailDraft, setAutoPushGmailDraft] = useState(false);
  const [autoSyncSheets, setAutoSyncSheets] = useState(true);
  const [runInitialScan, setRunInitialScan] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/onboarding");
        if (res.ok) {
          const data = (await res.json()) as {
            user: {
              name: string;
              email: string;
              headline: string;
              yearsExperience: string;
              skills: string;
              availability: string;
              expectedSalary: string;
              resumeSummary: string;
              portfolioUrl: string;
              linkedinUrl: string;
              whatsappNumber: string;
              whatsappProvider: string;
              notifyEmail: string;
              smtpUser: string;
              sheetsWebhookUrl: string;
            };
            roles: Array<{
              title: string;
              keywords: string;
              excludeKeywords: string;
              locations: string;
              workMode?: string;
              employmentType?: string;
              experienceLevel?: string;
              companyStage?: string;
              atsCompanies: string;
              sources: string;
              scheduleIntervalHours: number;
              autoNotifyWhatsapp: number;
              autoNotifyEmail: number;
              autoPushGmailDraft: number;
              autoSyncSheets: number;
            }>;
          };

          const u = data.user;
          setName(u.name || "");
          setHeadline(u.headline || "");
          if (u.yearsExperience) setYearsExperience(u.yearsExperience);
          setSkills(u.skills || "");
          if (u.availability) setAvailability(u.availability);
          setExpectedSalary(u.expectedSalary || "");
          setResumeSummary(u.resumeSummary || "");
          setPortfolioUrl(u.portfolioUrl || "");
          setLinkedinUrl(u.linkedinUrl || "");
          setWhatsappNumber(u.whatsappNumber || "");
          setWhatsappProvider(u.whatsappProvider || "none");
          setNotifyEmail(u.notifyEmail || u.email || "");
          setSmtpUser(u.smtpUser || "");
          setSheetsWebhookUrl(u.sheetsWebhookUrl || "");

          const r = data.roles?.[0];
          if (r) {
            setDesiredRole(r.title || "");
            setKeywords(r.keywords || "");
            setExcludeKeywords(r.excludeKeywords || "");
            setLocations(r.locations || "Remote, Worldwide");
            if (r.workMode) setWorkMode(r.workMode);
            if (r.employmentType) setEmploymentType(r.employmentType);
            if (r.experienceLevel) setExperienceLevel(r.experienceLevel);
            if (r.companyStage) setCompanyStage(r.companyStage);
            if (r.atsCompanies) setAtsCompanies(r.atsCompanies);
            setScheduleIntervalHours(r.scheduleIntervalHours ?? 6);
            setAutoNotifyWhatsapp(r.autoNotifyWhatsapp !== 0);
            setAutoNotifyEmail(r.autoNotifyEmail !== 0);
            setAutoPushGmailDraft(r.autoPushGmailDraft === 1);
            setAutoSyncSheets(r.autoSyncSheets !== 0);
            try {
              const srcs = JSON.parse(r.sources) as JobSourceId[];
              if (Array.isArray(srcs) && srcs.length > 0) setSelectedSources(srcs);
            } catch {
              // ignore
            }
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function toggleSource(id: JobSourceId) {
    setSelectedSources((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  function applyParsedResume(parsed: ParsedResumeData) {
    if (parsed.name) setName(parsed.name);
    if (parsed.headline) setHeadline(parsed.headline);
    if (parsed.yearsExperience) setYearsExperience(parsed.yearsExperience);
    if (parsed.skills) {
      setSkills(parsed.skills);
      setKeywords(parsed.skills);
    }
    if (parsed.resumeSummary) setResumeSummary(parsed.resumeSummary);
    if (parsed.portfolioUrl) setPortfolioUrl(parsed.portfolioUrl);
    if (parsed.linkedinUrl) setLinkedinUrl(parsed.linkedinUrl);
    if (parsed.desiredRole) setDesiredRole(parsed.desiredRole);
    if (parsed.phone && !whatsappNumber) setWhatsappNumber(parsed.phone);
  }

  async function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          headline,
          yearsExperience,
          skills,
          availability,
          expectedSalary,
          resumeSummary,
          portfolioUrl,
          linkedinUrl,
          desiredRole: desiredRole || headline || "Full Stack Engineer",
          keywords: keywords || skills || desiredRole,
          excludeKeywords,
          locations,
          workMode,
          employmentType,
          experienceLevel,
          companyStage,
          minSalary: expectedSalary,
          sources: selectedSources,
          atsCompanies,
          scheduleIntervalHours,
          whatsappNumber,
          whatsappProvider,
          whatsappApiKey: whatsappApiKey || undefined,
          notifyEmail,
          smtpUser,
          smtpPass: smtpPass || undefined,
          sheetsWebhookUrl,
          autoNotifyWhatsapp,
          autoNotifyEmail,
          autoPushGmailDraft,
          autoSyncSheets,
          runInitialScan,
        }),
      });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        setError(d.error || "Could not save preferences.");
        setSubmitting(false);
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while saving your preferences.");
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-[#e5e3dc] bg-white p-12 text-center text-xs text-[#8a8880]">
        Loading profile setup...
      </div>
    );
  }

  const stepsMeta = [
    { num: 1 as const, label: "Resume & Profile" },
    { num: 2 as const, label: "Role & Sources" },
    { num: 3 as const, label: "Delivery Channels" },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-[#e5e3dc] pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-[#141413]">
          Profile &amp; Preferences
        </h1>
        <p className="mt-1 text-sm text-[#5c5b55]">
          Drop your resume to pre-fill details, pick target roles and sources, and choose where to
          receive findings.
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-2">
        {stepsMeta.map((s) => {
          const active = step === s.num;
          const done = step > s.num;
          return (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num)}
              className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition ${
                active
                  ? "border-[#141413] bg-white text-[#141413]"
                  : done
                  ? "border-[#b8ddd2] bg-[#ebf5f2] text-[#0f6e56]"
                  : "border-[#e5e3dc] bg-[#faf9f5] text-[#5c5b55]"
              }`}
            >
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase opacity-75">
                  0{s.num}
                </div>
                <div className="text-xs font-semibold">{s.label}</div>
              </div>
              {done && <Check className="h-3.5 w-3.5 shrink-0" />}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}

      <form
        onSubmit={handleFinish}
        className="rounded-xl border border-[#e5e3dc] bg-white p-6 space-y-5"
      >
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#141413]">
              1. Resume &amp; Candidate Profile
            </h2>

            <ResumeDropzone onParsed={applyParsedResume} />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#141413]">Full name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">Headline *</label>
                <input
                  required
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Full-Stack Engineer | React, Next.js, Node.js"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[#141413]">Experience</label>
                <select
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="0-1">0–1 years (Fresher / Intern)</option>
                  <option value="1-3">1–3 years</option>
                  <option value="2-4">2–4 years</option>
                  <option value="4-7">4–7 years</option>
                  <option value="7+">7+ years</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">Availability</label>
                <select
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="Immediate">Immediate</option>
                  <option value="15 days">15 days</option>
                  <option value="30 days">30 days</option>
                  <option value="60+ days">60+ days</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Expected compensation
                </label>
                <input
                  value={expectedSalary}
                  onChange={(e) => setExpectedSalary(e.target.value)}
                  placeholder="e.g. $90k+ or ₹20 LPA"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#141413]">
                Core skills (comma-separated) *
              </label>
              <input
                required
                value={skills}
                onChange={(e) => {
                  setSkills(e.target.value);
                  if (!keywords) setKeywords(e.target.value);
                }}
                placeholder="TypeScript, React, Next.js, Node.js, Python"
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#141413]">
                Summary (used in outreach drafts)
              </label>
              <textarea
                rows={3}
                value={resumeSummary}
                onChange={(e) => setResumeSummary(e.target.value)}
                placeholder="Brief summary of what you've built and your key strengths..."
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Portfolio / GitHub URL
                </label>
                <input
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://github.com/yourhandle"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">LinkedIn URL</label>
                <input
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/yourhandle"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#141413] px-5 py-2 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28]"
              >
                Next: Role &amp; sources
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#141413]">
              2. Target Role, Preferences &amp; Sources
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Desired job role title *
                </label>
                <RoleTitleSelect
                  value={desiredRole}
                  onChange={(val) => {
                    setDesiredRole(val);
                    if (/intern/i.test(val)) {
                      setEmploymentType("internship");
                      setExcludeKeywords((prev) =>
                        prev
                          .split(",")
                          .map((s) => s.trim())
                          .filter((s) => s && s.toLowerCase() !== "intern")
                          .join(", ")
                      );
                    }
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Preferred locations
                </label>
                <input
                  value={locations}
                  onChange={(e) => setLocations(e.target.value)}
                  placeholder="Remote, Worldwide, India, Bangalore"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Search keywords *
                </label>
                <input
                  required
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="React, TypeScript, Next.js"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Exclude keywords
                </label>
                <input
                  value={excludeKeywords}
                  onChange={(e) => setExcludeKeywords(e.target.value)}
                  placeholder="unpaid"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-[#141413]">Work mode</label>
                <select
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">Onsite</option>
                  <option value="any">Any</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">Job type</label>
                <select
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="full_time">Full-time</option>
                  <option value="contract">Contract</option>
                  <option value="part_time">Part-time</option>
                  <option value="internship">Internship</option>
                  <option value="any">Any</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">Level</label>
                <select
                  value={experienceLevel}
                  onChange={(e) => setExperienceLevel(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="any">Any</option>
                  <option value="entry">Entry / Junior</option>
                  <option value="mid">Mid-Level</option>
                  <option value="senior">Senior / Staff</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">Company stage</label>
                <select
                  value={companyStage}
                  onChange={(e) => setCompanyStage(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="startup">Startups</option>
                  <option value="growth">Growth</option>
                  <option value="enterprise">Enterprise</option>
                  <option value="any">Any</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Target company slugs (ATS)
                </label>
                <input
                  value={atsCompanies}
                  onChange={(e) => setAtsCompanies(e.target.value)}
                  placeholder="linear, vercel, supabase, posthog"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Scan interval
                </label>
                <select
                  value={scheduleIntervalHours}
                  onChange={(e) => setScheduleIntervalHours(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm"
                >
                  <option value={1}>Every 1 hour</option>
                  <option value={6}>Every 6 hours</option>
                  <option value={12}>Every 12 hours</option>
                  <option value={24}>Daily (24h)</option>
                  <option value={0}>Manual only</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#141413] mb-2">
                Platforms &amp; sources
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                {ALL_JOB_SOURCES.map((src) => (
                  <label
                    key={src.id}
                    className="flex items-start gap-2 rounded-lg border border-[#e5e3dc] bg-[#faf9f5] p-2.5 text-xs cursor-pointer hover:border-[#141413]"
                  >
                    <input
                      type="checkbox"
                      checked={selectedSources.includes(src.id)}
                      onChange={() => toggleSource(src.id)}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="text-[#141413]">{src.label}</strong>
                      <span className="block text-[11px] text-[#5c5b55]">{src.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#d6d3c9] px-4 py-2 text-xs font-medium text-[#141413] hover:bg-[#f3f2ec]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#141413] px-5 py-2 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28]"
              >
                Next: Delivery
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-sm font-bold text-[#141413]">
              3. Delivery Channels &amp; First Scan
            </h2>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  WhatsApp provider
                </label>
                <select
                  value={whatsappProvider}
                  onChange={(e) => setWhatsappProvider(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm"
                >
                  <option value="none">Setup later (use wa.me links)</option>
                  <option value="callmebot">CallMeBot (Free)</option>
                  <option value="meta_cloud">Meta Cloud API</option>
                  <option value="twilio">Twilio</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Your WhatsApp number
                </label>
                <input
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+919876543210"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  WhatsApp API key
                </label>
                <input
                  type="password"
                  value={whatsappApiKey}
                  onChange={(e) => setWhatsappApiKey(e.target.value)}
                  placeholder="Optional API key"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Digest alert email
                </label>
                <input
                  type="email"
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Gmail address (SMTP/Drafts)
                </label>
                <input
                  type="email"
                  value={smtpUser}
                  onChange={(e) => setSmtpUser(e.target.value)}
                  placeholder="Optional"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#141413]">
                  Gmail App Password
                </label>
                <input
                  type="password"
                  value={smtpPass}
                  onChange={(e) => setSmtpPass(e.target.value)}
                  placeholder="Optional 16-char password"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#141413]">
                Google Sheets Apps Script Webhook URL (optional)
              </label>
              <input
                type="url"
                value={sheetsWebhookUrl}
                onChange={(e) => setSheetsWebhookUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 font-mono text-xs"
              />
            </div>

            <div className="space-y-2 rounded-lg border border-[#efede7] bg-[#faf9f5] p-4 text-xs text-[#5c5b55]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={autoNotifyWhatsapp}
                  onChange={(e) => setAutoNotifyWhatsapp(e.target.checked)}
                />
                Send matching digests to WhatsApp (when configured)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={autoNotifyEmail}
                  onChange={(e) => setAutoNotifyEmail(e.target.checked)}
                />
                Send matching digests to Email (when configured)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={autoPushGmailDraft}
                  onChange={(e) => setAutoPushGmailDraft(e.target.checked)}
                />
                Push outreach drafts directly to Gmail Drafts (IMAP)
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={autoSyncSheets}
                  onChange={(e) => setAutoSyncSheets(e.target.checked)}
                />
                Sync rows to Google Sheet webhook
              </label>
              <label className="flex items-center gap-2 font-semibold text-[#141413] pt-1">
                <input
                  type="checkbox"
                  checked={runInitialScan}
                  onChange={(e) => setRunInitialScan(e.target.checked)}
                />
                Run initial job scan right after saving
              </label>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#d6d3c9] px-4 py-2 text-xs font-medium text-[#141413] hover:bg-[#f3f2ec]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#141413] px-5 py-2 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {runInitialScan ? "Saving & scanning..." : "Saving..."}
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Save &amp; continue
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}

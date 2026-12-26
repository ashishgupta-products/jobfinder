"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Loader2, Save, Send } from "lucide-react";
import { APPS_SCRIPT_TEMPLATE } from "@/lib/notifications/sheets";
import { ResumeDropzone, type ParsedResumeData } from "@/components/ResumeDropzone";

interface UserSettings {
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
  hasWhatsappApiKey: boolean;
  whatsappExtra: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  hasSmtpPass: boolean;
  notifyEmail: string;
  sheetsWebhookUrl: string;
  aiProvider: string;
  hasAiApiKey: boolean;
}

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const [name, setName] = useState("");
  const [headline, setHeadline] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");
  const [skills, setSkills] = useState("");
  const [availability, setAvailability] = useState("");
  const [expectedSalary, setExpectedSalary] = useState("");
  const [resumeSummary, setResumeSummary] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");

  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [whatsappProvider, setWhatsappProvider] = useState("none");
  const [whatsappApiKey, setWhatsappApiKey] = useState("");
  const [hasWaKey, setHasWaKey] = useState(false);
  const [waExtraField1, setWaExtraField1] = useState("");
  const [waExtraField2, setWaExtraField2] = useState("");

  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState(465);
  const [smtpUser, setSmtpUser] = useState("");
  const [smtpPass, setSmtpPass] = useState("");
  const [hasSmtpPass, setHasSmtpPass] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState("");

  const [sheetsWebhookUrl, setSheetsWebhookUrl] = useState("");
  const [aiProvider, setAiProvider] = useState("template");
  const [aiApiKey, setAiApiKey] = useState("");
  const [hasAiKey, setHasAiKey] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/settings");
        if (res.ok) {
          const data = (await res.json()) as { user: UserSettings };
          const u = data.user;
          setName(u.name || "");
          setHeadline(u.headline || "");
          setYearsExperience(u.yearsExperience || "");
          setSkills(u.skills || "");
          setAvailability(u.availability || "");
          setExpectedSalary(u.expectedSalary || "");
          setResumeSummary(u.resumeSummary || "");
          setPortfolioUrl(u.portfolioUrl || "");
          setLinkedinUrl(u.linkedinUrl || "");
          setWhatsappNumber(u.whatsappNumber || "");
          setWhatsappProvider(u.whatsappProvider || "none");
          setHasWaKey(u.hasWhatsappApiKey);
          try {
            const extra = JSON.parse(u.whatsappExtra || "{}") as {
              phoneNumberId?: string;
              accountSid?: string;
              fromNumber?: string;
            };
            setWaExtraField1(extra.phoneNumberId || extra.accountSid || "");
            setWaExtraField2(extra.fromNumber || "");
          } catch {
            // ignore
          }
          setSmtpHost(u.smtpHost || "smtp.gmail.com");
          setSmtpPort(u.smtpPort || 465);
          setSmtpUser(u.smtpUser || "");
          setHasSmtpPass(u.hasSmtpPass);
          setNotifyEmail(u.notifyEmail || u.email || "");
          setSheetsWebhookUrl(u.sheetsWebhookUrl || "");
          setAiProvider(u.aiProvider || "template");
          setHasAiKey(u.hasAiApiKey);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const whatsappExtra =
        whatsappProvider === "meta_cloud"
          ? JSON.stringify({ phoneNumberId: waExtraField1.trim() })
          : whatsappProvider === "twilio"
          ? JSON.stringify({
              accountSid: waExtraField1.trim(),
              fromNumber: waExtraField2.trim(),
            })
          : "{}";

      const res = await fetch("/api/settings", {
        method: "PUT",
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
          whatsappNumber,
          whatsappProvider,
          whatsappApiKey: whatsappApiKey || undefined,
          whatsappExtra,
          smtpHost,
          smtpPort,
          smtpUser,
          smtpPass: smtpPass || undefined,
          notifyEmail,
          sheetsWebhookUrl,
          aiProvider,
          aiApiKey: aiApiKey || undefined,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { user: UserSettings };
        setHasWaKey(data.user.hasWhatsappApiKey);
        setHasSmtpPass(data.user.hasSmtpPass);
        setHasAiKey(data.user.hasAiApiKey);
        setWhatsappApiKey("");
        setSmtpPass("");
        setAiApiKey("");
        setNotice({ ok: true, text: "Settings saved." });
      } else {
        setNotice({ ok: false, text: "Failed to save settings." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleTest(channel: "whatsapp" | "email" | "gmail_draft" | "sheets") {
    setTesting(channel);
    setNotice(null);
    try {
      const res = await fetch("/api/settings/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel }),
      });
      const data = (await res.json()) as { ok?: boolean; detail?: string };
      setNotice({ ok: Boolean(data.ok), text: data.detail || "Test completed." });
    } finally {
      setTesting(null);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-[#e5e3dc] bg-white p-12 text-center text-xs text-[#8a8880]">
        Loading settings...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-7">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#e5e3dc] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141413]">
            Channels &amp; Profile
          </h1>
          <p className="mt-1 text-sm text-[#5c5b55]">
            Candidate details for drafts plus WhatsApp, Gmail, and Google Sheets connections.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#141413] px-4 py-2 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Save changes
        </button>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs ${
            notice.ok
              ? "border-[#b8ddd2] bg-[#ebf5f2] text-[#0f6e56]"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <Check className="h-4 w-4 shrink-0" />
          {notice.text}
        </div>
      )}

      {/* Candidate Profile */}
      <section className="rounded-xl border border-[#e5e3dc] bg-white p-6 space-y-4">
        <h2 className="text-sm font-bold text-[#141413]">1. Candidate Profile</h2>
        <ResumeDropzone
          onParsed={(parsed: ParsedResumeData) => {
            if (parsed.name) setName(parsed.name);
            if (parsed.headline) setHeadline(parsed.headline);
            if (parsed.yearsExperience) setYearsExperience(parsed.yearsExperience);
            if (parsed.skills) setSkills(parsed.skills);
            if (parsed.resumeSummary) setResumeSummary(parsed.resumeSummary);
            if (parsed.portfolioUrl) setPortfolioUrl(parsed.portfolioUrl);
            if (parsed.linkedinUrl) setLinkedinUrl(parsed.linkedinUrl);
            if (parsed.phone && !whatsappNumber) setWhatsappNumber(parsed.phone);
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#141413]">Full name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">Headline</label>
            <input
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Senior Full-Stack Engineer | React, Node.js"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">
              Portfolio / GitHub URL
            </label>
            <input
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="https://github.com/username"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">LinkedIn URL</label>
            <input
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="https://linkedin.com/in/username"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">
              Years of experience
            </label>
            <input
              value={yearsExperience}
              onChange={(e) => setYearsExperience(e.target.value)}
              placeholder="e.g. 2-4"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">
              Notice period / availability
            </label>
            <input
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              placeholder="e.g. Immediate / 30 days"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">Core skills</label>
            <input
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="React, TypeScript, Next.js, Node.js"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">
              Expected compensation
            </label>
            <input
              value={expectedSalary}
              onChange={(e) => setExpectedSalary(e.target.value)}
              placeholder="e.g. $90k+ or ₹20 LPA"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413]"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#141413]">
            Experience / resume summary
          </label>
          <textarea
            rows={3}
            value={resumeSummary}
            onChange={(e) => setResumeSummary(e.target.value)}
            placeholder="Concise background used in outreach emails..."
            className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413]"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2 border-t border-[#efede7] pt-4">
          <div>
            <label className="block text-xs font-semibold text-[#141413]">Draft writer mode</label>
            <select
              value={aiProvider}
              onChange={(e) => setAiProvider(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141413]"
            >
              <option value="template">Structured Template (Free, No Key)</option>
              <option value="gemini">Google Gemini (Optional Key)</option>
              <option value="openai">OpenAI (Optional Key)</option>
            </select>
          </div>
          {aiProvider !== "template" && (
            <div>
              <label className="block text-xs font-semibold text-[#141413]">
                API Key {hasAiKey ? "(Saved — leave blank to keep)" : ""}
              </label>
              <input
                type="password"
                value={aiApiKey}
                onChange={(e) => setAiApiKey(e.target.value)}
                placeholder="Paste API key..."
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>
      </section>

      {/* WhatsApp */}
      <section className="rounded-xl border border-[#e5e3dc] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#141413]">2. WhatsApp Alerts</h2>
            <p className="text-xs text-[#5c5b55]">
              CallMeBot for free personal alerts, or Meta WhatsApp Cloud API / Twilio.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleTest("whatsapp")}
            disabled={testing !== null}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3c9] px-3 py-1.5 text-xs font-semibold text-[#141413] hover:bg-[#f3f2ec]"
          >
            <Send className="h-3.5 w-3.5" />
            {testing === "whatsapp" ? "Sending..." : "Test WhatsApp"}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-[#141413]">Provider</label>
            <select
              value={whatsappProvider}
              onChange={(e) => setWhatsappProvider(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm"
            >
              <option value="none">Disabled</option>
              <option value="callmebot">CallMeBot (Free Personal)</option>
              <option value="meta_cloud">Meta WhatsApp Cloud API</option>
              <option value="twilio">Twilio WhatsApp</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">
              WhatsApp number (with country code)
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
              API Key / Token {hasWaKey ? "(Saved)" : ""}
            </label>
            <input
              type="password"
              value={whatsappApiKey}
              onChange={(e) => setWhatsappApiKey(e.target.value)}
              placeholder={hasWaKey ? "••••••••" : "Paste API key"}
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
            />
          </div>
        </div>

        {whatsappProvider === "callmebot" && (
          <div className="rounded-lg border border-[#b8ddd2] bg-[#ebf5f2] p-3.5 text-xs text-[#0f6e56] space-y-1">
            <div>
              <strong>CallMeBot setup:</strong> Add <code className="font-mono">+34 644 97 54 14</code>{" "}
              to contacts, send <code className="font-mono">I allow callmebot to send me messages</code> on
              WhatsApp, and paste the returned API key above.
            </div>
            <div className="text-[11px] opacity-85">
              If the bot number rotates, verify the current number at{" "}
              <a
                href="https://www.callmebot.com/blog/free-api-whatsapp-messages/"
                target="_blank"
                rel="noreferrer"
                className="underline font-semibold"
              >
                callmebot.com
              </a>
              .
            </div>
          </div>
        )}

        {whatsappProvider === "meta_cloud" && (
          <div>
            <label className="block text-xs font-semibold text-[#141413]">
              Meta Phone Number ID
            </label>
            <input
              value={waExtraField1}
              onChange={(e) => setWaExtraField1(e.target.value)}
              placeholder="e.g. 1049284928173"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
            />
          </div>
        )}

        {whatsappProvider === "twilio" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-[#141413]">
                Twilio Account SID
              </label>
              <input
                value={waExtraField1}
                onChange={(e) => setWaExtraField1(e.target.value)}
                placeholder="AC..."
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#141413]">
                Twilio From Number
              </label>
              <input
                value={waExtraField2}
                onChange={(e) => setWaExtraField2(e.target.value)}
                placeholder="+14155238886"
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}
      </section>

      {/* Email & Gmail Drafts */}
      <section className="rounded-xl border border-[#e5e3dc] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#141413]">
              3. Gmail SMTP &amp; IMAP Drafts
            </h2>
            <p className="text-xs text-[#5c5b55]">
              Connect Gmail + App Password to receive digests and save prepared outreach directly to
              Gmail Drafts.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleTest("email")}
              disabled={testing !== null}
              className="rounded-lg border border-[#d6d3c9] px-3 py-1.5 text-xs font-semibold text-[#141413] hover:bg-[#f3f2ec]"
            >
              {testing === "email" ? "Sending..." : "Test email"}
            </button>
            <button
              type="button"
              onClick={() => handleTest("gmail_draft")}
              disabled={testing !== null}
              className="rounded-lg border border-[#d6d3c9] px-3 py-1.5 text-xs font-semibold text-[#141413] hover:bg-[#f3f2ec]"
            >
              {testing === "gmail_draft" ? "Pushing..." : "Test Gmail draft"}
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold text-[#141413]">Digest email</label>
            <input
              type="email"
              value={notifyEmail}
              onChange={(e) => setNotifyEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">Gmail / SMTP user</label>
            <input
              type="email"
              value={smtpUser}
              onChange={(e) => setSmtpUser(e.target.value)}
              placeholder="you@gmail.com"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">
              App password {hasSmtpPass ? "(Saved)" : ""}
            </label>
            <input
              type="password"
              value={smtpPass}
              onChange={(e) => setSmtpPass(e.target.value)}
              placeholder={hasSmtpPass ? "••••••••" : "16-char app password"}
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">SMTP host : port</label>
            <div className="mt-1 flex gap-2">
              <input
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                className="w-full rounded-lg border border-[#d6d3c9] px-3 py-2 font-mono text-xs"
              />
              <input
                type="number"
                value={smtpPort}
                onChange={(e) => setSmtpPort(Number(e.target.value))}
                className="w-20 rounded-lg border border-[#d6d3c9] px-2 py-2 font-mono text-xs"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Google Sheets */}
      <section className="rounded-xl border border-[#e5e3dc] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#141413]">
              4. Google Sheets Webhook (Apps Script)
            </h2>
            <p className="text-xs text-[#5c5b55]">
              Open a Google Sheet → Extensions → Apps Script, paste the handler below, deploy as
              Web App (Access: Anyone), and paste the URL here.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleTest("sheets")}
            disabled={testing !== null}
            className="rounded-lg border border-[#d6d3c9] px-3 py-1.5 text-xs font-semibold text-[#141413] hover:bg-[#f3f2ec]"
          >
            {testing === "sheets" ? "Syncing..." : "Test Sheets sync"}
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#141413]">
            Apps Script Web App URL
          </label>
          <input
            type="url"
            value={sheetsWebhookUrl}
            onChange={(e) => setSheetsWebhookUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/AKfycb.../exec"
            className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 font-mono text-xs"
          />
        </div>

        <div className="relative rounded-lg border border-[#e5e3dc] bg-[#1a1a19] p-4 font-mono text-xs text-[#e5e3dc] overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
              setNotice({ ok: true, text: "Copied Apps Script code." });
            }}
            className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md border border-[#3a3a37] bg-[#2a2a28] px-2.5 py-1 text-[11px] font-medium text-[#faf9f5] hover:bg-[#3a3a37]"
          >
            <Copy className="h-3 w-3" />
            Copy
          </button>
          <pre className="leading-relaxed">{APPS_SCRIPT_TEMPLATE}</pre>
        </div>
      </section>
    </form>
  );
}

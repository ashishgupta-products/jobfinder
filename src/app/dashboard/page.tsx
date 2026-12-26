"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Clock, Loader2, Mail, Play } from "lucide-react";

interface JobItem {
  id: string;
  title: string;
  company: string;
  location: string;
  source: string;
  matchScore: number;
  contactName: string;
  contactRole: string;
  contactEmail: string;
  contactWhatsapp: string;
  contactLinkedin: string;
  applyUrl: string;
  discoveredAt: string;
}

interface RoleItem {
  id: string;
  title: string;
  keywords: string;
  isActive: number;
  adminApproved?: number;
  lastRunAt: string | null;
  scheduleIntervalHours: number;
}

interface ScanRunItem {
  id: string;
  triggerType: string;
  status: string;
  jobsFound: number;
  newJobsSaved: number;
  contactsEnriched: number;
  draftsCreated: number;
  summary: string;
  startedAt: string;
}

interface DeliveryLogItem {
  id: string;
  channel: string;
  status: string;
  recipient: string;
  message: string;
  createdAt: string;
}

export default function DashboardOverviewPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [runs, setRuns] = useState<ScanRunItem[]>([]);
  const [logs, setLogs] = useState<DeliveryLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [scanMessage, setScanMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function loadAll() {
    setLoading(true);
    try {
      const meRes = await fetch("/api/auth/me");
      if (meRes.ok) {
        const me = (await meRes.json()) as { user?: { onboardingCompleted?: boolean } };
        if (me.user && !me.user.onboardingCompleted) {
          router.replace("/dashboard/onboarding");
          return;
        }
      }
      const [jobsRes, rolesRes, runsRes] = await Promise.all([
        fetch("/api/jobs"),
        fetch("/api/roles"),
        fetch("/api/runs"),
      ]);
      if (jobsRes.ok) {
        const d = (await jobsRes.json()) as { jobs: JobItem[] };
        setJobs(d.jobs || []);
      }
      if (rolesRes.ok) {
        const d = (await rolesRes.json()) as { roles: RoleItem[] };
        setRoles(d.roles || []);
      }
      if (runsRes.ok) {
        const d = (await runsRes.json()) as { runs: ScanRunItem[]; logs: DeliveryLogItem[] };
        setRuns(d.runs || []);
        setLogs(d.logs || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleRunScan() {
    setScanning(true);
    setScanMessage(null);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        error?: string;
        results?: Array<{
          title: string;
          newJobsSaved: number;
          contactsEnriched: number;
          draftsCreated: number;
        }>;
      };
      if (!res.ok) {
        setScanMessage({ ok: false, text: data.error || "Scan failed" });
      } else {
        const totalNew = (data.results || []).reduce((acc, r) => acc + r.newJobsSaved, 0);
        const totalContacts = (data.results || []).reduce((acc, r) => acc + r.contactsEnriched, 0);
        const totalDrafts = (data.results || []).reduce((acc, r) => acc + r.draftsCreated, 0);
        setScanMessage({
          ok: true,
          text: `Saved ${totalNew} new role(s), enriched ${totalContacts} contact(s), and prepared ${totalDrafts} draft(s).`,
        });
        await loadAll();
      }
    } catch {
      setScanMessage({ ok: false, text: "Network error during scan." });
    } finally {
      setScanning(false);
    }
  }

  const contactsCount = jobs.filter((j) => j.contactEmail || j.contactWhatsapp).length;
  const whatsappCount = jobs.filter((j) => j.contactWhatsapp).length;
  const activeRoles = roles.filter((r) => r.isActive === 1).length;

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#e5e3dc] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141413]">Overview</h1>
          <p className="mt-1 text-sm text-[#5c5b55]">
            Live discoveries, extracted hiring contacts, and prepared outreach drafts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/dashboard/roles"
            className="rounded-lg border border-[#d6d3c9] bg-white px-3.5 py-2 text-xs font-semibold text-[#141413] hover:bg-[#f3f2ec] transition"
          >
            Role agents
          </Link>
          <button
            onClick={handleRunScan}
            disabled={scanning}
            className="inline-flex items-center gap-2 rounded-lg bg-[#141413] px-4 py-2 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28] disabled:opacity-60 transition"
          >
            {scanning ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {scanning ? "Scanning boards..." : "Run job scan"}
          </button>
        </div>
      </div>

      {scanMessage && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
            scanMessage.ok
              ? "border-[#b8ddd2] bg-[#ebf5f2] text-[#0f6e56]"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <Check className="h-4 w-4 shrink-0" />
          {scanMessage.text}
        </div>
      )}

      {/* Compact Metric Strip */}
      <div className="grid grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#e5e3dc] rounded-xl border border-[#e5e3dc] bg-white lg:grid-cols-4">
        <div className="p-4 sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8a8880]">
            Matched roles
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#141413]">
            {jobs.length}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8a8880]">
            Direct contacts
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#0f6e56]">
            {contactsCount}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8a8880]">
            WhatsApp / phone
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#141413]">
            {whatsappCount}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8a8880]">
            Active agents
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-[#141413]">
            {activeRoles}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-[#e5e3dc] bg-white">
          <div className="flex items-center justify-between border-b border-[#e5e3dc] px-5 py-3.5">
            <h2 className="text-sm font-bold text-[#141413]">Recent findings</h2>
            <Link
              href="/dashboard/jobs"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#5c5b55] hover:text-[#141413]"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-[#8a8880]">Loading findings...</div>
          ) : jobs.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-[#141413]">No jobs scanned yet</p>
              <p className="mt-1 text-xs text-[#5c5b55]">
                Click &ldquo;Run job scan&rdquo; to search across your enabled platforms.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#efede7]">
              {jobs.slice(0, 7).map((j) => (
                <div key={j.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-[#141413]">{j.title}</span>
                      <span className="font-mono text-[11px] font-semibold text-[#0f6e56] bg-[#ebf5f2] px-1.5 py-0.5 rounded">
                        {j.matchScore}%
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-[#5c5b55]">
                      {j.company} · {j.location || "Remote"} · {j.source}
                    </div>
                    {(j.contactEmail || j.contactWhatsapp || j.contactName) && (
                      <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                        {j.contactName && (
                          <a
                            href={
                              j.contactLinkedin ||
                              `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
                                `${j.contactName} ${j.company}`
                              )}`
                            }
                            target="_blank"
                            rel="noreferrer"
                            className="rounded border border-[#e5e3dc] bg-[#faf9f5] px-2 py-0.5 text-[#141413] hover:border-[#141413] transition"
                          >
                            {j.contactName}
                            {j.contactRole ? ` · ${j.contactRole}` : ""} ↗
                          </a>
                        )}
                        {j.contactEmail && (
                          <a
                            href={`mailto:${j.contactEmail}`}
                            className="rounded border border-[#e5e3dc] bg-white px-2 py-0.5 font-mono text-[11px] text-[#141413] hover:border-[#141413] transition"
                          >
                            {j.contactEmail}
                          </a>
                        )}
                        {j.contactWhatsapp && (
                          <a
                            href={`https://wa.me/${j.contactWhatsapp.replace(/\D/g, "")}`}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded border border-[#b8ddd2] bg-[#ebf5f2] px-2 py-0.5 font-mono text-[11px] text-[#0f6e56] hover:opacity-85 transition"
                          >
                            WA {j.contactWhatsapp}
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                  <Link
                    href="/dashboard/drafts"
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#d6d3c9] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#f3f2ec]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Draft
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-[#e5e3dc] bg-white">
            <div className="border-b border-[#e5e3dc] px-5 py-3.5">
              <h2 className="text-sm font-bold text-[#141413]">Scan history</h2>
            </div>
            <div className="p-4 space-y-2.5">
              {runs.length === 0 ? (
                <p className="text-xs text-[#8a8880]">No scans executed yet.</p>
              ) : (
                runs.slice(0, 4).map((r) => (
                  <div
                    key={r.id}
                    className="rounded-lg border border-[#efede7] bg-[#faf9f5] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between font-semibold text-[#141413]">
                      <span className="font-mono text-[11px] uppercase">{r.triggerType}</span>
                      <span
                        className={
                          r.status === "completed" ? "text-[#0f6e56]" : "text-amber-700"
                        }
                      >
                        {r.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[#5c5b55] leading-relaxed">{r.summary}</p>
                    <div className="mt-1.5 flex items-center gap-1 font-mono text-[10px] text-[#8a8880]">
                      <Clock className="h-3 w-3" />
                      {new Date(r.startedAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#e5e3dc] bg-white">
            <div className="flex items-center justify-between border-b border-[#e5e3dc] px-5 py-3.5">
              <h2 className="text-sm font-bold text-[#141413]">Delivery log</h2>
              <Link
                href="/dashboard/settings"
                className="text-xs font-semibold text-[#5c5b55] hover:text-[#141413]"
              >
                Configure
              </Link>
            </div>
            <div className="p-4 space-y-2">
              {logs.length === 0 ? (
                <p className="text-xs text-[#8a8880]">
                  Connect WhatsApp, Gmail, or Google Sheets in Channels to see deliveries.
                </p>
              ) : (
                logs.slice(0, 5).map((l) => (
                  <div
                    key={l.id}
                    className="flex items-start justify-between gap-2 rounded-lg border border-[#efede7] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-semibold uppercase text-[#141413]">
                        {l.channel}
                      </span>
                      <div className="truncate text-[#5c5b55]">{l.message}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        l.status === "sent"
                          ? "bg-[#ebf5f2] text-[#0f6e56]"
                          : l.status === "skipped"
                          ? "bg-[#f3f2ec] text-[#5c5b55]"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {l.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
  User,
} from "lucide-react";

interface JobRow {
  id: string;
  title: string;
  company: string;
  companyUrl: string;
  location: string;
  remote: number;
  salary: string;
  source: string;
  applyUrl: string;
  descriptionSnippet: string;
  matchScore: number;
  matchReasons: string;
  contactName: string;
  contactRole: string;
  contactEmail: string;
  contactEmailSource: string;
  contactEmailConfidence: number;
  allEmails: string;
  contactWhatsapp: string;
  contactLinkedin: string;
  status: string;
  discoveredAt: string;
}

export default function JobsPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [onlyContacts, setOnlyContacts] = useState(false);
  const [onlyWhatsapp, setOnlyWhatsapp] = useState(false);
  const [syncingSheets, setSyncingSheets] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [syncMsg, setSyncMsg] = useState("");

  async function loadJobs() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (onlyContacts) params.set("hasContact", "true");
      if (onlyWhatsapp) params.set("hasWhatsapp", "true");

      const res = await fetch(`/api/jobs?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { jobs: JobRow[] };
        setJobs(data.jobs || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, onlyContacts, onlyWhatsapp]);

  async function handleStatusChange(jobId: string, status: string) {
    await fetch(`/api/jobs/${jobId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status } : j)));
  }

  async function handleDelete(jobId: string) {
    await fetch(`/api/jobs/${jobId}`, { method: "DELETE" });
    setJobs((prev) => prev.filter((j) => j.id !== jobId));
  }

  async function handleSyncSheets() {
    setSyncingSheets(true);
    setSyncMsg("");
    try {
      const res = await fetch("/api/jobs/export", { method: "POST" });
      const data = (await res.json()) as { detail?: string };
      setSyncMsg(data.detail || (res.ok ? "Synced to Google Sheets" : "Sync failed"));
    } finally {
      setSyncingSheets(false);
    }
  }

  async function handleReenrich() {
    setEnriching(true);
    setSyncMsg("");
    try {
      const res = await fetch("/api/jobs/enrich", { method: "POST" });
      const data = (await res.json()) as {
        processed?: number;
        emailsFound?: number;
        whatsappFound?: number;
      };
      if (res.ok) {
        setSyncMsg(
          `Refreshed ${data.processed ?? 0} job(s): ${data.emailsFound ?? 0} email(s), ${data.whatsappFound ?? 0} WhatsApp/phone contact(s).`
        );
        await loadJobs();
      } else {
        setSyncMsg("Contact enrichment failed.");
      }
    } finally {
      setEnriching(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#e5e3dc] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141413]">Job Findings</h1>
          <p className="mt-1 text-sm text-[#5c5b55]">
            Extracted founder emails, hiring contacts, WhatsApp numbers, and application links.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleReenrich}
            disabled={enriching}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-2 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28] disabled:opacity-60 transition"
          >
            {enriching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            {enriching ? "Finding contacts..." : "Refresh contacts"}
          </button>
          <a
            href="/api/jobs/export"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-xs font-semibold text-[#141413] hover:bg-[#f3f2ec]"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </a>
          <button
            onClick={handleSyncSheets}
            disabled={syncingSheets}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#b8ddd2] bg-[#ebf5f2] px-3 py-2 text-xs font-semibold text-[#0f6e56] hover:opacity-90 disabled:opacity-60"
          >
            {syncingSheets ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-3.5 w-3.5" />
            )}
            Sync Sheets
          </button>
        </div>
      </div>

      {syncMsg && (
        <div className="rounded-lg border border-[#e5e3dc] bg-white px-4 py-2.5 text-xs text-[#141413]">
          {syncMsg}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#e5e3dc] bg-white p-3.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#8a8880]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadJobs()}
            placeholder="Filter by role, company, contact name, or email..."
            className="w-full rounded-lg border border-[#d6d3c9] pl-8 pr-3 py-1.5 text-sm text-[#141413] placeholder-[#8a8880] focus:border-[#141413] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#d6d3c9] bg-white px-3 py-1.5 text-xs font-medium text-[#141413]"
        >
          <option value="all">All statuses</option>
          <option value="new">New</option>
          <option value="drafted">Draft prepared</option>
          <option value="applied">Applied</option>
          <option value="replied">Replied</option>
          <option value="archived">Archived</option>
        </select>
        <label className="flex items-center gap-1.5 text-xs font-medium text-[#5c5b55] cursor-pointer">
          <input
            type="checkbox"
            checked={onlyContacts}
            onChange={(e) => setOnlyContacts(e.target.checked)}
          />
          Has email/phone
        </label>
        <label className="flex items-center gap-1.5 text-xs font-medium text-[#5c5b55] cursor-pointer">
          <input
            type="checkbox"
            checked={onlyWhatsapp}
            onChange={(e) => setOnlyWhatsapp(e.target.checked)}
          />
          Has WhatsApp
        </label>
        <button
          onClick={loadJobs}
          className="rounded-lg bg-[#141413] px-3.5 py-1.5 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28]"
        >
          Apply
        </button>
      </div>

      {/* Findings List */}
      {loading ? (
        <div className="rounded-xl border border-[#e5e3dc] bg-white p-12 text-center text-xs text-[#8a8880]">
          Loading findings...
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#d6d3c9] bg-white p-12 text-center text-sm text-[#5c5b55]">
          No findings match these filters. Run a scan from Overview or Role Agents.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => {
            const waDigits = job.contactWhatsapp.replace(/\D/g, "");
            const waText = encodeURIComponent(
              `Hi${job.contactName ? " " + job.contactName.split(" ")[0] : ""}, I saw the ${
                job.title
              } role at ${job.company} and wanted to connect directly.`
            );

            let extraEmails: Array<{ email: string; source: string; label: string }> = [];
            try {
              extraEmails = JSON.parse(job.allEmails || "[]");
            } catch {
              extraEmails = [];
            }

            return (
              <div
                key={job.id}
                className="flex flex-col justify-between rounded-xl border border-[#e5e3dc] bg-white p-5 hover:border-[#c9c6bc] transition"
              >
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#141413] leading-snug line-clamp-2">
                      {job.title}
                    </h3>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-[#0f6e56] bg-[#ebf5f2] px-2 py-0.5 rounded">
                      {job.matchScore}%
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-[#5c5b55]">
                    <strong className="font-semibold text-[#141413]">{job.company}</strong>
                    <span>·</span>
                    <span className="truncate max-w-[160px]">{job.location || "Remote"}</span>
                    <span className="rounded border border-[#e5e3dc] bg-[#faf9f5] px-1.5 py-0.5 text-[10px] font-medium text-[#5c5b55]">
                      {job.source}
                    </span>
                  </div>

                  {job.salary && (
                    <div className="mt-1 font-mono text-[11px] text-[#5c5b55]">{job.salary}</div>
                  )}

                  {job.descriptionSnippet && (
                    <p className="mt-2.5 line-clamp-2 text-xs text-[#5c5b55] leading-relaxed">
                      {job.descriptionSnippet}
                    </p>
                  )}

                  {/* Contact Details */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {job.contactName && (
                      <a
                        href={
                          job.contactLinkedin ||
                          `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(
                            `${job.contactName} ${job.company}`
                          )}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        title={
                          job.contactLinkedin
                            ? "Open LinkedIn profile"
                            : "Search contact on LinkedIn"
                        }
                        className="inline-flex max-w-full items-center gap-1 rounded-md border border-[#d6d3c9] bg-[#faf9f5] px-2 py-1 text-[11px] font-medium text-[#141413] hover:border-[#141413] transition"
                      >
                        <User className="h-3 w-3 shrink-0 text-[#5c5b55]" />
                        <span className="truncate">
                          {job.contactName}
                          {job.contactRole ? ` (${job.contactRole})` : ""}
                        </span>
                        <ExternalLink className="h-2.5 w-2.5 shrink-0 text-[#8a8880]" />
                      </a>
                    )}

                    {job.contactEmail ? (
                      <a
                        href={`mailto:${job.contactEmail}`}
                        className="inline-flex max-w-full items-center gap-1 rounded-md border border-[#d6d3c9] bg-white px-2 py-1 font-mono text-[11px] font-medium text-[#141413] hover:border-[#141413] transition"
                      >
                        <Mail className="h-3 w-3 shrink-0 text-[#0f6e56]" />
                        <span className="truncate">{job.contactEmail}</span>
                        <span className="shrink-0 text-[10px] text-[#8a8880]">
                          ({job.contactEmailConfidence}%)
                        </span>
                      </a>
                    ) : (
                      <span className="rounded-md border border-[#efede7] px-2 py-1 text-[11px] text-[#8a8880]">
                        No email resolved
                      </span>
                    )}

                    {job.contactWhatsapp && (
                      <a
                        href={`https://wa.me/${waDigits}?text=${waText}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-[#b8ddd2] bg-[#ebf5f2] px-2 py-1 font-mono text-[11px] font-semibold text-[#0f6e56] hover:opacity-90"
                      >
                        <MessageCircle className="h-3 w-3 shrink-0" />
                        {job.contactWhatsapp}
                      </a>
                    )}

                    {job.contactLinkedin && (
                      <a
                        href={job.contactLinkedin}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-[#d6d3c9] bg-white px-2 py-1 text-[11px] font-medium text-[#5c5b55] hover:text-[#141413]"
                      >
                        LinkedIn <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    )}
                  </div>

                  {extraEmails.length > 1 && (
                    <div className="mt-2 truncate font-mono text-[10px] text-[#8a8880]">
                      +{extraEmails.length - 1} more:{" "}
                      {extraEmails
                        .slice(1, 3)
                        .map((e) => e.email)
                        .join(", ")}
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#efede7] pt-3">
                  <select
                    value={job.status}
                    onChange={(e) => handleStatusChange(job.id, e.target.value)}
                    className="rounded-lg border border-[#d6d3c9] bg-white px-2 py-1 text-[11px] font-medium text-[#141413]"
                  >
                    <option value="new">New</option>
                    <option value="drafted">Draft prepared</option>
                    <option value="applied">Applied</option>
                    <option value="replied">Replied</option>
                    <option value="archived">Archived</option>
                  </select>

                  <div className="flex items-center gap-1.5">
                    <Link
                      href="/dashboard/drafts"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#141413] px-2.5 py-1 text-[11px] font-semibold text-[#faf9f5] hover:bg-[#2a2a28]"
                    >
                      <Mail className="h-3 w-3" />
                      Draft
                    </Link>
                    <a
                      href={job.applyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#d6d3c9] bg-white px-2.5 py-1 text-[11px] font-medium text-[#141413] hover:bg-[#f3f2ec]"
                    >
                      Listing <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                    <button
                      onClick={() => handleDelete(job.id)}
                      title="Delete job"
                      className="rounded-lg border border-[#e5e3dc] p-1 text-[#8a8880] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

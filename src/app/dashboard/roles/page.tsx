"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, PauseCircle, Play, PlayCircle, Plus, Trash2 } from "lucide-react";
import { ALL_JOB_SOURCES, DEFAULT_JOB_SOURCES, type JobSourceId } from "@/lib/scraper/types";
import { RoleTitleSelect } from "@/components/RoleTitleSelect";

interface RoleProfile {
  id: string;
  title: string;
  keywords: string;
  excludeKeywords: string;
  locations: string;
  remoteOnly: number;
  sources: string;
  atsCompanies: string;
  minMatchScore: number;
  scheduleIntervalHours: number;
  autoNotifyWhatsapp: number;
  autoNotifyEmail: number;
  autoPushGmailDraft: number;
  autoSyncSheets: number;
  isActive: number;
  adminApproved?: number;
  lastRunAt: string | null;
}

export default function RolesPage() {
  const [roles, setRoles] = useState<RoleProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [scanningId, setScanningId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [title, setTitle] = useState("");
  const [keywords, setKeywords] = useState("");
  const [excludeKeywords, setExcludeKeywords] = useState("unpaid");
  const [locations, setLocations] = useState("Remote, Worldwide");
  const [remoteOnly, setRemoteOnly] = useState(true);
  const [selectedSources, setSelectedSources] = useState<JobSourceId[]>(DEFAULT_JOB_SOURCES);
  const [atsCompanies, setAtsCompanies] = useState("linear, vercel, supabase, posthog");
  const [minMatchScore, setMinMatchScore] = useState(25);
  const [scheduleIntervalHours, setScheduleIntervalHours] = useState(6);
  const [autoNotifyWhatsapp, setAutoNotifyWhatsapp] = useState(true);
  const [autoNotifyEmail, setAutoNotifyEmail] = useState(true);
  const [autoPushGmailDraft, setAutoPushGmailDraft] = useState(false);
  const [autoSyncSheets, setAutoSyncSheets] = useState(true);

  async function loadRoles() {
    setLoading(true);
    try {
      const res = await fetch("/api/roles");
      if (res.ok) {
        const data = (await res.json()) as { roles: RoleProfile[] };
        setRoles(data.roles || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRoles();
  }, []);

  function toggleSource(id: JobSourceId) {
    setSelectedSources((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          keywords,
          excludeKeywords,
          locations,
          remoteOnly,
          sources: selectedSources,
          atsCompanies,
          minMatchScore,
          scheduleIntervalHours,
          autoNotifyWhatsapp,
          autoNotifyEmail,
          autoPushGmailDraft,
          autoSyncSheets,
        }),
      });
      if (res.ok) {
        setTitle("");
        setKeywords("");
        setFeedback({ ok: true, text: "Role agent created." });
        await loadRoles();
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleScanRole(roleId: string) {
    setScanningId(roleId);
    setFeedback(null);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roleProfileId: roleId }),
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
        setFeedback({ ok: false, text: data.error || "Scan failed" });
      } else {
        const r = data.results?.[0];
        if (r) {
          setFeedback({
            ok: true,
            text: `Scanned "${r.title}": saved ${r.newJobsSaved} job(s), enriched ${r.contactsEnriched} contact(s), prepared ${r.draftsCreated} draft(s).`,
          });
        }
        await loadRoles();
      }
    } finally {
      setScanningId(null);
    }
  }

  async function handleToggleActive(role: RoleProfile) {
    await fetch(`/api/roles/${role.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: role.isActive !== 1 }),
    });
    await loadRoles();
  }

  async function handleDelete(roleId: string) {
    await fetch(`/api/roles/${roleId}`, { method: "DELETE" });
    await loadRoles();
  }

  return (
    <div className="space-y-7">
      <div className="border-b border-[#e5e3dc] pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-[#141413]">Role Agents</h1>
        <p className="mt-1 text-sm text-[#5c5b55]">
          Define target roles, keywords, platforms, and scan intervals.
        </p>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs ${
            feedback.ok
              ? "border-[#b8ddd2] bg-[#ebf5f2] text-[#0f6e56]"
              : "border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <Check className="h-4 w-4 shrink-0" />
          {feedback.text}
        </div>
      )}

      <div className="grid gap-7 lg:grid-cols-5">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-2 space-y-4 rounded-xl border border-[#e5e3dc] bg-white p-5 h-fit"
        >
          <h2 className="text-sm font-bold text-[#141413]">New role agent</h2>

          <div>
            <label className="block text-xs font-semibold text-[#141413]">
              Desired role title *
            </label>
            <RoleTitleSelect value={title} onChange={setTitle} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#141413]">
              Keywords (comma-separated) *
            </label>
            <input
              required
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              placeholder="React, Next.js, TypeScript, Node.js"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413] focus:border-[#141413] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#141413]">Locations</label>
              <input
                value={locations}
                onChange={(e) => setLocations(e.target.value)}
                placeholder="Remote, India, US"
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#141413]">Exclude words</label>
              <input
                value={excludeKeywords}
                onChange={(e) => setExcludeKeywords(e.target.value)}
                placeholder="unpaid"
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#141413]">Min match %</label>
              <input
                type="number"
                min={0}
                max={95}
                value={minMatchScore}
                onChange={(e) => setMinMatchScore(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#141413]">Schedule</label>
              <select
                value={scheduleIntervalHours}
                onChange={(e) => setScheduleIntervalHours(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#141413] focus:outline-none"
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
            <label className="block text-xs font-semibold text-[#141413]">
              Target company slugs (ATS)
            </label>
            <input
              value={atsCompanies}
              onChange={(e) => setAtsCompanies(e.target.value)}
              placeholder="linear, vercel, stripe, anthropic"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413] focus:border-[#141413] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#141413] mb-2">
              Platforms to scan
            </label>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {ALL_JOB_SOURCES.map((src) => (
                <label key={src.id} className="flex items-start gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedSources.includes(src.id)}
                    onChange={() => toggleSource(src.id)}
                    className="mt-0.5 rounded border-[#d6d3c9]"
                  />
                  <span>
                    <strong className="text-[#141413]">{src.label}</strong>
                    <span className="block text-[11px] text-[#5c5b55]">{src.description}</span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 border-t border-[#efede7] pt-3 text-xs text-[#5c5b55]">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={remoteOnly}
                onChange={(e) => setRemoteOnly(e.target.checked)}
              />
              Prioritize remote-friendly roles
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={autoNotifyWhatsapp}
                onChange={(e) => setAutoNotifyWhatsapp(e.target.checked)}
              />
              Send findings to WhatsApp
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={autoNotifyEmail}
                onChange={(e) => setAutoNotifyEmail(e.target.checked)}
              />
              Send email digest
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={autoPushGmailDraft}
                onChange={(e) => setAutoPushGmailDraft(e.target.checked)}
              />
              Save drafts directly to Gmail Drafts (IMAP)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={autoSyncSheets}
                onChange={(e) => setAutoSyncSheets(e.target.checked)}
              />
              Sync rows to Google Sheet webhook
            </label>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#141413] py-2.5 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28] disabled:opacity-60"
          >
            {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
            Create role agent
          </button>
        </form>

        <div className="lg:col-span-3 space-y-3">
          {loading ? (
            <div className="rounded-xl border border-[#e5e3dc] bg-white p-8 text-center text-xs text-[#8a8880]">
              Loading role agents...
            </div>
          ) : roles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d6d3c9] bg-white p-8 text-center text-sm text-[#5c5b55]">
              No role agents configured yet.
            </div>
          ) : (
            roles.map((role) => {
              let sourceList: string[] = [];
              try {
                sourceList = JSON.parse(role.sources);
              } catch {
                sourceList = [];
              }
              return (
                <div
                  key={role.id}
                  className="rounded-xl border border-[#e5e3dc] bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-bold text-[#141413]">{role.title}</h3>
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                            role.isActive
                              ? "bg-[#ebf5f2] text-[#0f6e56]"
                              : "bg-[#f3f2ec] text-[#5c5b55]"
                          }`}
                        >
                          {role.isActive ? "Active" : "Paused"}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                            role.adminApproved === 1
                              ? "border border-[#d6d3c9] bg-[#faf9f5] text-[#141413]"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}
                        >
                          {role.adminApproved === 1 ? "Query allowed" : "Pending admin"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#5c5b55]">
                        <strong className="text-[#141413]">Keywords:</strong> {role.keywords}
                      </p>
                      <p className="mt-0.5 text-xs text-[#8a8880]">
                        {role.locations || "Any"} · Min {role.minMatchScore}% ·{" "}
                        {role.scheduleIntervalHours > 0
                          ? `Every ${role.scheduleIntervalHours}h`
                          : "Manual"}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleScanRole(role.id)}
                        disabled={scanningId === role.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-3 py-1.5 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28] disabled:opacity-60"
                      >
                        {scanningId === role.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        Run scan
                      </button>
                      <button
                        onClick={() => handleToggleActive(role)}
                        title={role.isActive ? "Pause agent" : "Resume agent"}
                        className="rounded-lg border border-[#d6d3c9] p-1.5 text-[#5c5b55] hover:bg-[#f3f2ec]"
                      >
                        {role.isActive ? (
                          <PauseCircle className="h-4 w-4" />
                        ) : (
                          <PlayCircle className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        onClick={() => handleDelete(role.id)}
                        title="Delete role agent"
                        className="rounded-lg border border-[#e5e3dc] p-1.5 text-[#8a8880] hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {sourceList.map((s) => (
                      <span
                        key={s}
                        className="rounded border border-[#efede7] bg-[#faf9f5] px-2 py-0.5 font-mono text-[10px] text-[#5c5b55]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>

                  {role.lastRunAt && (
                    <div className="mt-3 font-mono text-[10px] text-[#8a8880]">
                      Last run: {new Date(role.lastRunAt).toLocaleString()}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

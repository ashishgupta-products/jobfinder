"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Loader2,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";

interface AdminOverview {
  metrics: {
    totalUsers: number;
    adminCount: number;
    totalRoleAgents: number;
    activeRoleAgents: number;
    approvedRoleAgents: number;
    pendingRoleAgents: number;
    totalJobs: number;
    jobsWithEmail: number;
    jobsWithWhatsapp: number;
    totalDrafts: number;
    draftsSent: number;
    totalScans: number;
    deliveriesSent: number;
    deliveriesFailed: number;
  };
  users: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    headline: string;
    onboardingCompleted: boolean;
    channels: {
      whatsapp: string | null;
      smtp: boolean;
      sheets: boolean;
    };
    counts: {
      roles: number;
      activeRoles: number;
      jobs: number;
      drafts: number;
    };
    createdAt: string;
  }>;
  roleProfiles: Array<{
    id: string;
    userId: string;
    userName: string;
    userEmail: string;
    title: string;
    keywords: string;
    locations: string;
    sourceCount: number;
    scheduleIntervalHours: number;
    isActive: boolean;
    adminApproved: boolean;
    lastRunAt: string | null;
    createdAt: string;
  }>;
  recentRuns: Array<{
    id: string;
    userName: string;
    userEmail: string;
    triggerType: string;
    status: string;
    jobsFound: number;
    newJobsSaved: number;
    contactsEnriched: number;
    summary: string;
    startedAt: string;
  }>;
  recentDeliveries: Array<{
    id: string;
    userName: string;
    channel: string;
    status: string;
    recipient: string;
    message: string;
    createdAt: string;
  }>;
}

export default function AdminPanelPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [search, setSearch] = useState("");
  const [approvalFilter, setApprovalFilter] = useState<"all" | "pending" | "approved">("all");
  const [runningCron, setRunningCron] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function loadOverview() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/overview");
      if (res.status === 403 || res.status === 401) {
        setForbidden(true);
        return;
      }
      if (res.ok) {
        const json = (await res.json()) as AdminOverview;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
  }, []);

  async function handleRoleChange(userId: string, role: "admin" | "user") {
    setNotice(null);
    const res = await fetch(`/api/admin/users/${userId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role }),
    });
    const body = (await res.json()) as { error?: string };
    if (!res.ok) {
      setNotice({ ok: false, text: body.error || "Could not update user role." });
      return;
    }
    setNotice({ ok: true, text: `Updated user role to ${role}.` });
    await loadOverview();
  }

  async function handleDeleteUser(userId: string, email: string) {
    if (!window.confirm(`Delete user ${email} and all their jobs, roles, and drafts?`)) {
      return;
    }
    setNotice(null);
    const res = await fetch(`/api/admin/users/${userId}`, { method: "DELETE" });
    const body = (await res.json()) as { error?: string };
    if (!res.ok) {
      setNotice({ ok: false, text: body.error || "Could not delete user." });
      return;
    }
    setNotice({ ok: true, text: `Deleted user ${email}.` });
    await loadOverview();
  }

  async function handleToggleRoleApproval(roleId: string, approve: boolean) {
    setNotice(null);
    const res = await fetch(`/api/admin/roles/${roleId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminApproved: approve }),
    });
    const body = (await res.json()) as { error?: string };
    if (!res.ok) {
      setNotice({ ok: false, text: body.error || "Could not update profile approval." });
      return;
    }
    setNotice({
      ok: true,
      text: approve
        ? "Approved role profile for live querying."
        : "Revoked query permission for this role profile.",
    });
    await loadOverview();
  }

  async function handleRunGlobalCron() {
    setRunningCron(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/cron", { method: "POST" });
      const body = (await res.json()) as {
        processed?: number;
        summary?: Array<{ status: string; newJobs?: number }>;
        error?: string;
      };
      if (!res.ok) {
        setNotice({ ok: false, text: body.error || "Global cron failed." });
      } else {
        const ran = (body.summary || []).filter((s) => s.status === "ran");
        const added = ran.reduce((acc, s) => acc + (s.newJobs || 0), 0);
        setNotice({
          ok: true,
          text: `Checked ${body.processed ?? 0} approved agent(s): ${ran.length} ran, ${added} new job(s) saved.`,
        });
        await loadOverview();
      }
    } finally {
      setRunningCron(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-[#e5e3dc] bg-white p-12 text-center text-xs text-[#8a8880]">
        Loading admin console...
      </div>
    );
  }

  if (forbidden || !data) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-rose-200 bg-white p-8 text-center">
        <ShieldAlert className="mx-auto h-9 w-9 text-rose-500" />
        <h1 className="mt-3 text-base font-bold text-[#141413]">Admin Access Required</h1>
        <p className="mt-1 text-xs text-[#5c5b55]">
          This page is restricted to platform administrators.
        </p>
      </div>
    );
  }

  const filteredUsers = data.users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${u.name} ${u.email} ${u.headline} ${u.role}`.toLowerCase().includes(q);
  });

  const filteredProfiles = (data.roleProfiles || []).filter((p) => {
    if (approvalFilter === "pending" && p.adminApproved) return false;
    if (approvalFilter === "approved" && !p.adminApproved) return false;
    return true;
  });

  return (
    <div className="space-y-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-[#e5e3dc] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141413]">Admin Console</h1>
          <p className="mt-1 text-sm text-[#5c5b55]">
            Manage user accounts, role query permissions, and platform scan telemetry.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadOverview}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-xs font-semibold text-[#141413] hover:bg-[#f3f2ec]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            onClick={handleRunGlobalCron}
            disabled={runningCron}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-4 py-2 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28] disabled:opacity-60"
          >
            {runningCron ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            Run approved scans
          </button>
        </div>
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

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[#e5e3dc] rounded-xl border border-[#e5e3dc] bg-white lg:grid-cols-4">
        <div className="p-4 sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8a8880]">
            Users
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#141413]">
            {data.metrics.totalUsers}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5c5b55]">
            {data.metrics.adminCount} admin · {data.metrics.approvedRoleAgents}/
            {data.metrics.totalRoleAgents} profiles allowed
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8a8880]">
            Indexed jobs
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#141413]">
            {data.metrics.totalJobs}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5c5b55]">
            {data.metrics.jobsWithEmail} emails · {data.metrics.jobsWithWhatsapp} WhatsApp
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8a8880]">
            Drafts
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#141413]">
            {data.metrics.totalDrafts}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5c5b55]">{data.metrics.draftsSent} sent</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8a8880]">
            Deliveries
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-[#0f6e56]">
            {data.metrics.deliveriesSent}
          </div>
          <div className="mt-0.5 text-[11px] text-[#5c5b55]">
            {data.metrics.deliveriesFailed} failed · {data.metrics.totalScans} recent scans
          </div>
        </div>
      </div>

      {/* Role Profile Query Approvals */}
      <section className="rounded-xl border border-[#e5e3dc] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#141413]">
              Role Profile Query Permissions
            </h2>
            <p className="text-xs text-[#5c5b55]">
              Only approved profiles run live platform queries &amp; scheduled scans.{" "}
              <strong className="text-amber-800">{data.metrics.pendingRoleAgents} pending</strong> ·{" "}
              <strong className="text-[#0f6e56]">{data.metrics.approvedRoleAgents} allowed</strong>
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-[#e5e3dc] bg-[#faf9f5] p-1 text-xs">
            {(["all", "pending", "approved"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setApprovalFilter(tab)}
                className={`rounded-md px-3 py-1 font-semibold capitalize transition ${
                  approvalFilter === tab
                    ? "bg-[#141413] text-[#faf9f5]"
                    : "text-[#5c5b55] hover:text-[#141413]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#e5e3dc] text-[11px] uppercase text-[#8a8880]">
                <th className="py-2.5 pr-4">User</th>
                <th className="py-2.5 pr-4">Role &amp; Keywords</th>
                <th className="py-2.5 pr-4">Load / Schedule</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Permission</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efede7]">
              {filteredProfiles.map((p) => (
                <tr key={p.id} className="hover:bg-[#faf9f5]">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-[#141413]">{p.userName}</div>
                    <div className="font-mono text-[11px] text-[#8a8880]">{p.userEmail}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-[#141413]">{p.title}</div>
                    <div className="text-[#5c5b55] truncate max-w-[260px]">{p.keywords}</div>
                  </td>
                  <td className="py-3 pr-4 text-[#5c5b55]">
                    <div className="font-mono text-[11px]">
                      {p.sourceCount} sources ·{" "}
                      {p.scheduleIntervalHours > 0
                        ? `${p.scheduleIntervalHours}h`
                        : "manual"}
                    </div>
                    <div className="text-[11px] text-[#8a8880]">
                      {p.isActive ? "Agent active" : "Agent paused"}
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        p.adminApproved
                          ? "bg-[#ebf5f2] text-[#0f6e56]"
                          : "bg-amber-50 text-amber-800 border border-amber-200"
                      }`}
                    >
                      {p.adminApproved ? "Allowed" : "Pending"}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    {p.adminApproved ? (
                      <button
                        onClick={() => handleToggleRoleApproval(p.id, false)}
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Revoke
                      </button>
                    ) : (
                      <button
                        onClick={() => handleToggleRoleApproval(p.id, true)}
                        className="rounded-lg bg-[#141413] px-3 py-1 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28]"
                      >
                        Allow
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Users Table */}
      <section className="rounded-xl border border-[#e5e3dc] bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-[#141413]">Accounts</h2>
          <div className="relative min-w-[230px]">
            <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-[#8a8880]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter users..."
              className="w-full rounded-lg border border-[#d6d3c9] pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#e5e3dc] text-[11px] uppercase text-[#8a8880]">
                <th className="py-2.5 pr-4">User</th>
                <th className="py-2.5 pr-4">Channels</th>
                <th className="py-2.5 pr-4">Usage</th>
                <th className="py-2.5 pr-4">Role</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efede7]">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-[#faf9f5]">
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-[#141413]">{u.name}</div>
                    <div className="font-mono text-[11px] text-[#8a8880]">{u.email}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex flex-wrap gap-1">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                          u.onboardingCompleted
                            ? "bg-[#ebf5f2] text-[#0f6e56]"
                            : "bg-[#f3f2ec] text-[#5c5b55]"
                        }`}
                      >
                        {u.onboardingCompleted ? "onboarded" : "setup"}
                      </span>
                      {u.channels.whatsapp && (
                        <span className="rounded border border-[#e5e3dc] px-1.5 py-0.5 font-mono text-[10px] text-[#5c5b55]">
                          wa:{u.channels.whatsapp}
                        </span>
                      )}
                      {u.channels.smtp && (
                        <span className="rounded border border-[#e5e3dc] px-1.5 py-0.5 font-mono text-[10px] text-[#5c5b55]">
                          smtp
                        </span>
                      )}
                      {u.channels.sheets && (
                        <span className="rounded border border-[#e5e3dc] px-1.5 py-0.5 font-mono text-[10px] text-[#5c5b55]">
                          sheets
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 pr-4 font-mono text-[11px] text-[#5c5b55]">
                    {u.counts.activeRoles}/{u.counts.roles} agents · {u.counts.jobs} jobs ·{" "}
                    {u.counts.drafts} drafts
                  </td>
                  <td className="py-3 pr-4">
                    <select
                      value={u.role}
                      onChange={(e) =>
                        handleRoleChange(u.id, e.target.value as "admin" | "user")
                      }
                      className="rounded-lg border border-[#d6d3c9] bg-white px-2 py-1 text-xs font-medium"
                    >
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      onClick={() => handleDeleteUser(u.id, u.email)}
                      title="Delete user"
                      className="rounded-lg border border-[#e5e3dc] p-1.5 text-[#8a8880] hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Scans & Deliveries */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#e5e3dc] bg-white p-6 space-y-3">
          <h2 className="text-sm font-bold text-[#141413]">Recent scan runs</h2>
          {data.recentRuns.length === 0 ? (
            <p className="text-xs text-[#8a8880]">No scans recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {data.recentRuns.map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-[#efede7] bg-[#faf9f5] p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#141413]">
                      {r.userName} ({r.triggerType})
                    </span>
                    <span
                      className={`font-mono text-[10px] font-semibold uppercase ${
                        r.status === "completed" ? "text-[#0f6e56]" : "text-rose-700"
                      }`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[#5c5b55]">{r.summary}</p>
                  <div className="mt-1 font-mono text-[10px] text-[#8a8880]">
                    {new Date(r.startedAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-[#e5e3dc] bg-white p-6 space-y-3">
          <h2 className="text-sm font-bold text-[#141413]">Delivery logs</h2>
          {data.recentDeliveries.length === 0 ? (
            <p className="text-xs text-[#8a8880]">No deliveries recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {data.recentDeliveries.map((d) => (
                <div
                  key={d.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#efede7] p-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#141413]">
                      {d.userName} · <span className="font-mono uppercase">{d.channel}</span>
                    </div>
                    <div className="truncate text-[#5c5b55]">{d.message}</div>
                    <div className="mt-0.5 font-mono text-[10px] text-[#8a8880]">
                      {new Date(d.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      d.status === "sent"
                        ? "bg-[#ebf5f2] text-[#0f6e56]"
                        : d.status === "skipped"
                        ? "bg-[#f3f2ec] text-[#5c5b55]"
                        : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {d.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

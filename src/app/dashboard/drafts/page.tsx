"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  FolderInput,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Save,
  Send,
} from "lucide-react";

interface DraftWithJob {
  draft: {
    id: string;
    jobId: string;
    toEmail: string;
    toName: string;
    subject: string;
    body: string;
    status: string;
    updatedAt: string;
  };
  job: {
    id: string;
    title: string;
    company: string;
    location: string;
    applyUrl: string;
    contactName: string;
    contactRole: string;
    contactEmail: string;
    contactWhatsapp: string;
    matchScore: number;
  };
}

export default function DraftsStudioPage() {
  const [items, setItems] = useState<DraftWithJob[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  async function loadDrafts(keepSelection = true) {
    setLoading(true);
    try {
      const res = await fetch("/api/drafts");
      if (res.ok) {
        const data = (await res.json()) as { drafts: DraftWithJob[] };
        const list = data.drafts || [];
        setItems(list);
        if (list.length > 0) {
          const target =
            (keepSelection && list.find((d) => d.draft.id === selectedId)) || list[0];
          selectDraft(target);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  function selectDraft(item: DraftWithJob) {
    setSelectedId(item.draft.id);
    setToEmail(item.draft.toEmail || item.job.contactEmail || "");
    setSubject(item.draft.subject);
    setBody(item.draft.body);
    setNotice(null);
  }

  useEffect(() => {
    loadDrafts(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const current = items.find((i) => i.draft.id === selectedId) || null;

  async function handleSave() {
    if (!current) return;
    setBusyAction("save");
    setNotice(null);
    try {
      const res = await fetch(`/api/drafts/${current.draft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toEmail, subject, body }),
      });
      if (res.ok) {
        setNotice({ ok: true, text: "Draft saved." });
        await loadDrafts(true);
      } else {
        setNotice({ ok: false, text: "Failed to save draft." });
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRegenerate() {
    if (!current) return;
    setBusyAction("regen");
    setNotice(null);
    try {
      const res = await fetch("/api/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: current.job.id }),
      });
      if (res.ok) {
        setNotice({ ok: true, text: "Draft regenerated from your latest profile." });
        await loadDrafts(true);
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAction(action: "push_gmail_draft" | "send_smtp" | "mark_sent") {
    if (!current) return;
    setBusyAction(action);
    setNotice(null);
    try {
      const res = await fetch(`/api/drafts/${current.draft.id}/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, toEmail, subject, body }),
      });
      const data = (await res.json()) as { ok?: boolean; detail?: string; error?: string };
      if (res.ok && data.ok) {
        setNotice({ ok: true, text: data.detail || "Done." });
        await loadDrafts(true);
      } else {
        setNotice({ ok: false, text: data.error || data.detail || "Action failed." });
      }
    } finally {
      setBusyAction(null);
    }
  }

  function getGmailComposeLink() {
    const url = new URL("https://mail.google.com/mail/");
    url.searchParams.set("view", "cm");
    url.searchParams.set("fs", "1");
    if (toEmail) url.searchParams.set("to", toEmail);
    url.searchParams.set("su", subject);
    url.searchParams.set("body", body);
    return url.toString();
  }

  function handleCopy() {
    navigator.clipboard.writeText(`To: ${toEmail}\nSubject: ${subject}\n\n${body}`);
    setNotice({ ok: true, text: "Copied email draft to clipboard." });
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-[#e5e3dc] pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-[#141413]">Email Drafts</h1>
        <p className="mt-1 text-sm text-[#5c5b55]">
          Review prepared outreach emails, open in Gmail, save to your Gmail Drafts folder, or send
          via SMTP.
        </p>
      </div>

      {loading ? (
        <div className="rounded-xl border border-[#e5e3dc] bg-white p-12 text-center text-xs text-[#8a8880]">
          Loading prepared drafts...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#d6d3c9] bg-white p-12 text-center text-sm text-[#5c5b55]">
          No email drafts yet. Run a scan to prepare outreach emails for matching jobs.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-2 max-h-[72vh] overflow-y-auto pr-1">
            {items.map((item) => {
              const active = item.draft.id === selectedId;
              return (
                <button
                  key={item.draft.id}
                  onClick={() => selectDraft(item)}
                  className={`w-full text-left rounded-xl border p-3.5 transition ${
                    active
                      ? "border-[#141413] bg-white shadow-2xs"
                      : "border-[#e5e3dc] bg-[#faf9f5] hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-[#141413]">
                      {item.job.company}
                    </span>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        item.draft.status === "sent"
                          ? "bg-[#ebf5f2] text-[#0f6e56]"
                          : item.draft.status === "pushed_to_gmail"
                          ? "border border-[#d6d3c9] bg-white text-[#141413]"
                          : "bg-[#f3f2ec] text-[#5c5b55]"
                      }`}
                    >
                      {item.draft.status.replace(/_/g, " ")}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-xs font-medium text-[#5c5b55]">
                    {item.job.title}
                  </div>
                  <div className="mt-1 truncate font-mono text-[11px] text-[#8a8880]">
                    {item.draft.toEmail || item.job.contactEmail || "No recipient email"}
                  </div>
                </button>
              );
            })}
          </div>

          {current && (
            <div className="lg:col-span-8 rounded-xl border border-[#e5e3dc] bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#efede7] pb-4">
                <div>
                  <h2 className="text-base font-bold text-[#141413]">
                    {current.job.title} · {current.job.company}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5c5b55]">
                    {current.job.contactName
                      ? `${current.job.contactName}${
                          current.job.contactRole ? ` (${current.job.contactRole})` : ""
                        }`
                      : "Hiring team"}{" "}
                    ·{" "}
                    <a
                      href={current.job.applyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#141413] underline underline-offset-2 inline-flex items-center gap-0.5"
                    >
                      Listing <ExternalLink className="h-3 w-3" />
                    </a>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleRegenerate}
                    disabled={busyAction !== null}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#d6d3c9] px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#f3f2ec]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Regenerate
                  </button>
                  <button
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#d6d3c9] px-3 py-1.5 text-xs font-medium text-[#141413] hover:bg-[#f3f2ec]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </button>
                </div>
              </div>

              {notice && (
                <div
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                    notice.ok
                      ? "border-[#b8ddd2] bg-[#ebf5f2] text-[#0f6e56]"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  {notice.text}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#141413]">To</label>
                <input
                  type="email"
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  placeholder="founder@company.com"
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 font-mono text-xs text-[#141413] focus:border-[#141413] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#141413]">Subject</label>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2 text-sm text-[#141413] focus:border-[#141413] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#141413]">Message</label>
                <textarea
                  rows={11}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#d6d3c9] px-3 py-2.5 text-sm leading-relaxed text-[#141413] focus:border-[#141413] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#efede7]">
                <button
                  onClick={handleSave}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-xs font-semibold text-[#141413] hover:bg-[#f3f2ec]"
                >
                  {busyAction === "save" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save
                </button>

                <a
                  href={getGmailComposeLink()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#141413] px-3.5 py-2 text-xs font-semibold text-[#faf9f5] hover:bg-[#2a2a28]"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Open in Gmail
                </a>

                <button
                  onClick={() => handleAction("push_gmail_draft")}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#d6d3c9] bg-[#faf9f5] px-3.5 py-2 text-xs font-semibold text-[#141413] hover:bg-[#f3f2ec] disabled:opacity-60"
                >
                  {busyAction === "push_gmail_draft" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FolderInput className="h-3.5 w-3.5" />
                  )}
                  Save to Gmail Drafts
                </button>

                <button
                  onClick={() => handleAction("send_smtp")}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#b8ddd2] bg-[#ebf5f2] px-3.5 py-2 text-xs font-semibold text-[#0f6e56] hover:opacity-90 disabled:opacity-60"
                >
                  {busyAction === "send_smtp" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  Send via SMTP
                </button>

                {current.job.contactWhatsapp && (
                  <a
                    href={`https://wa.me/${current.job.contactWhatsapp.replace(
                      /\D/g,
                      ""
                    )}?text=${encodeURIComponent(body.slice(0, 800))}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#b8ddd2] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f6e56] hover:bg-[#ebf5f2]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                )}

                <button
                  onClick={() => handleAction("mark_sent")}
                  disabled={busyAction !== null}
                  className="ml-auto text-xs font-medium text-[#5c5b55] hover:text-[#141413]"
                >
                  Mark sent
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

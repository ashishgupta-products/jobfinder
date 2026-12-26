import nodemailer from "nodemailer";
import { ImapFlow } from "imapflow";
import type { JobRow, UserRow } from "@/db/schema";

export interface EmailResult {
  ok: boolean;
  detail: string;
  uid?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildJobDigestEmail(
  jobs: JobRow[],
  roleTitle: string
): { subject: string; text: string; html: string } {
  const subject = `JobFinder Radar: ${jobs.length} new match${
    jobs.length === 1 ? "" : "es"
  } for ${roleTitle}`;

  const textLines = [
    `Found ${jobs.length} matching role(s) for "${roleTitle}":`,
    "",
    ...jobs.map((j, idx) =>
      [
        `${idx + 1}. ${j.title} at ${j.company} (${j.matchScore}% match)`,
        `   Source: ${j.source} | Location: ${j.location || "N/A"}`,
        j.contactName ? `   Contact: ${j.contactName} (${j.contactRole || "Team"})` : "",
        j.contactEmail ? `   Email: ${j.contactEmail} [${j.contactEmailSource}]` : "",
        j.contactWhatsapp ? `   WhatsApp/Phone: ${j.contactWhatsapp}` : "",
        `   Apply: ${j.applyUrl}`,
        "",
      ]
        .filter(Boolean)
        .join("\n")
    ),
    "Outreach email drafts have been prepared in your Draft Studio for review.",
  ];

  const rowsHtml = jobs
    .map(
      (j) => `
      <tr style="border-bottom:1px solid #e2e8f0;">
        <td style="padding:12px 8px;">
          <strong>${escapeHtml(j.title)}</strong><br/>
          <span style="color:#475569;font-size:13px;">${escapeHtml(j.company)} · ${escapeHtml(
        j.location || "Remote"
      )} · ${escapeHtml(j.source)}</span>
        </td>
        <td style="padding:12px 8px;font-size:13px;">
          ${j.contactName ? `<strong>${escapeHtml(j.contactName)}</strong><br/>` : ""}
          ${j.contactEmail ? `Email: ${escapeHtml(j.contactEmail)}<br/>` : ""}
          ${j.contactWhatsapp ? `WhatsApp: ${escapeHtml(j.contactWhatsapp)}<br/>` : ""}
          ${!j.contactEmail && !j.contactWhatsapp ? `<span style="color:#94a3b8;">Apply via portal</span>` : ""}
        </td>
        <td style="padding:12px 8px;text-align:center;font-weight:bold;color:#0f766e;">
          ${j.matchScore}%
        </td>
        <td style="padding:12px 8px;">
          <a href="${escapeHtml(j.applyUrl)}" style="color:#2563eb;text-decoration:none;">View Job →</a>
        </td>
      </tr>`
    )
    .join("");

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:720px;margin:0 auto;color:#0f172a;">
      <h2 style="margin-bottom:4px;">JobFinder Radar Digest</h2>
      <p style="color:#475569;margin-top:0;">${jobs.length} new role(s) matching <strong>${escapeHtml(
        roleTitle
      )}</strong>. Personalized outreach drafts are ready in your dashboard.</p>
      <table style="width:100%;border-collapse:collapse;margin-top:16px;">
        <thead>
          <tr style="background:#f8fafc;text-align:left;font-size:12px;color:#64748b;text-transform:uppercase;">
            <th style="padding:10px 8px;">Role & Company</th>
            <th style="padding:10px 8px;">Founder / Contact</th>
            <th style="padding:10px 8px;text-align:center;">Match</th>
            <th style="padding:10px 8px;">Link</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>`;

  return { subject, text: textLines.join("\n"), html };
}

export async function sendEmailViaUserOrPlatform(
  user: Pick<UserRow, "smtpHost" | "smtpPort" | "smtpUser" | "smtpPass" | "name" | "email">,
  params: { to: string; subject: string; text: string; html?: string }
): Promise<EmailResult> {
  if (!params.to) {
    return { ok: false, detail: "Recipient email is missing." };
  }

  // 1. User's SMTP (e.g., Gmail App Password — 100% free)
  if (user.smtpUser && user.smtpPass) {
    try {
      const port = user.smtpPort || 465;
      const transporter = nodemailer.createTransport({
        host: user.smtpHost || "smtp.gmail.com",
        port,
        secure: port === 465,
        auth: {
          user: user.smtpUser,
          pass: user.smtpPass,
        },
      });
      await transporter.sendMail({
        from: `"${user.name}" <${user.smtpUser}>`,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });
      return { ok: true, detail: `Sent via SMTP (${user.smtpUser})` };
    } catch (err) {
      return {
        ok: false,
        detail: err instanceof Error ? err.message : "SMTP send failed",
      };
    }
  }

  // 2. Optional Resend fallback
  if (process.env.RESEND_API_KEY) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM || "JobFinder Radar <onboarding@resend.dev>",
          to: [params.to],
          subject: params.subject,
          text: params.text,
          html: params.html,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        return { ok: true, detail: "Sent via Resend API" };
      }
      const err = await res.text();
      return { ok: false, detail: `Resend error: ${err.slice(0, 160)}` };
    } catch (err) {
      return {
        ok: false,
        detail: err instanceof Error ? err.message : "Resend request failed",
      };
    }
  }

  return {
    ok: false,
    detail: "No SMTP credentials configured. Add your Gmail & App Password in Settings (or use Open in Gmail).",
  };
}

/**
 * Pushes a prepared outreach email directly into the user's Gmail [Gmail]/Drafts folder via IMAP
 * so the user can simply open Gmail, review the draft, and click Send!
 */
export async function pushDraftToGmailImap(
  user: Pick<UserRow, "smtpUser" | "smtpPass" | "name">,
  draft: { toEmail: string; subject: string; body: string }
): Promise<EmailResult> {
  if (!user.smtpUser || !user.smtpPass) {
    return {
      ok: false,
      detail: "Configure your Gmail address and App Password in Settings to push directly to Gmail Drafts.",
    };
  }

  const imapHost = user.smtpUser.endsWith("@gmail.com")
    ? "imap.gmail.com"
    : "imap.gmail.com";

  const client = new ImapFlow({
    host: imapHost,
    port: 993,
    secure: true,
    auth: {
      user: user.smtpUser,
      pass: user.smtpPass,
    },
    logger: false,
  });

  try {
    await client.connect();
    const mailboxes = await client.list();
    const draftsBox =
      mailboxes.find(
        (m) =>
          m.specialUse === "\\Drafts" ||
          m.path.toLowerCase().includes("draft")
      )?.path || "[Gmail]/Drafts";

    const rfc822 = [
      `From: "${user.name.replace(/"/g, "")}" <${user.smtpUser}>`,
      draft.toEmail ? `To: ${draft.toEmail}` : `To: `,
      `Subject: ${draft.subject.replace(/\r?\n/g, " ")}`,
      `Date: ${new Date().toUTCString()}`,
      `MIME-Version: 1.0`,
      `Content-Type: text/plain; charset=utf-8`,
      ``,
      draft.body,
    ].join("\r\n");

    const appended = await client.append(draftsBox, rfc822, ["\\Draft"]);
    await client.logout();

    const uid =
      appended && typeof appended === "object" && "uid" in appended
        ? String((appended as { uid?: number }).uid ?? "")
        : "";

    return {
      ok: true,
      detail: `Saved into ${draftsBox} for ${user.smtpUser}`,
      uid,
    };
  } catch (err) {
    try {
      await client.logout();
    } catch {
      // ignore
    }
    return {
      ok: false,
      detail: err instanceof Error ? err.message : "IMAP Draft push failed",
    };
  }
}

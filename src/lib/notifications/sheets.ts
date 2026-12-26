import type { JobRow } from "@/db/schema";

export interface SheetsSyncResult {
  ok: boolean;
  detail: string;
}

export async function syncJobsToGoogleSheetsWebhook(
  webhookUrl: string | null | undefined,
  jobs: JobRow[]
): Promise<SheetsSyncResult> {
  const url = (webhookUrl || "").trim();
  if (!url) {
    return { ok: false, detail: "Google Sheets Webhook URL not configured." };
  }
  if (jobs.length === 0) {
    return { ok: true, detail: "No new rows to sync." };
  }

  try {
    const rows = jobs.map((j) => ({
      discoveredAt: j.discoveredAt,
      title: j.title,
      company: j.company,
      matchScore: j.matchScore,
      location: j.location,
      salary: j.salary,
      source: j.source,
      contactName: j.contactName,
      contactRole: j.contactRole,
      contactEmail: j.contactEmail,
      contactEmailSource: j.contactEmailSource,
      contactWhatsapp: j.contactWhatsapp,
      contactLinkedin: j.contactLinkedin,
      applyUrl: j.applyUrl,
      status: j.status,
    }));

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows }),
      signal: AbortSignal.timeout(10000),
    });

    if (res.ok) {
      return { ok: true, detail: `Synced ${rows.length} row(s) to Google Sheet.` };
    }
    const errText = await res.text();
    return { ok: false, detail: `Webhook returned ${res.status}: ${errText.slice(0, 140)}` };
  } catch (err) {
    return {
      ok: false,
      detail: err instanceof Error ? err.message : "Sheets webhook request failed",
    };
  }
}

function csvCell(value: unknown): string {
  const str = String(value ?? "").replace(/\r?\n/g, " ");
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateJobsCsv(jobs: JobRow[]): string {
  const headers = [
    "Discovered At",
    "Job Title",
    "Company",
    "Match %",
    "Location",
    "Remote",
    "Salary",
    "Source",
    "Contact Name",
    "Contact Role",
    "Contact Email",
    "Email Source",
    "Contact WhatsApp / Phone",
    "LinkedIn",
    "Apply URL",
    "Status",
  ];

  const lines = [
    headers.map(csvCell).join(","),
    ...jobs.map((j) =>
      [
        j.discoveredAt,
        j.title,
        j.company,
        j.matchScore,
        j.location,
        j.remote ? "Yes" : "No",
        j.salary,
        j.source,
        j.contactName,
        j.contactRole,
        j.contactEmail,
        j.contactEmailSource,
        j.contactWhatsapp,
        j.contactLinkedin,
        j.applyUrl,
        j.status,
      ]
        .map(csvCell)
        .join(",")
    ),
  ];

  return lines.join("\n");
}

export const APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      "Discovered At", "Role", "Company", "Match %", "Location", "Salary",
      "Source", "Contact Name", "Contact Role", "Contact Email",
      "Email Source", "WhatsApp / Phone", "LinkedIn", "Apply URL", "Status"
    ]);
  }
  var payload = JSON.parse(e.postData.contents);
  var rows = payload.rows || [];
  rows.forEach(function(r) {
    sheet.appendRow([
      r.discoveredAt, r.title, r.company, r.matchScore, r.location, r.salary,
      r.source, r.contactName, r.contactRole, r.contactEmail,
      r.contactEmailSource, r.contactWhatsapp, r.contactLinkedin, r.applyUrl, r.status
    ]);
  });
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true, added: rows.length }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

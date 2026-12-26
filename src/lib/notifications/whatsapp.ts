import type { JobRow, UserRow } from "@/db/schema";

export interface WhatsappSendResult {
  ok: boolean;
  provider: string;
  detail: string;
}

export function formatWhatsappDigest(jobs: JobRow[], roleTitle: string): string {
  const lines: string[] = [
    `*JobFinder Radar — ${jobs.length} new match${jobs.length === 1 ? "" : "es"} for "${roleTitle}"*`,
    "",
  ];

  for (const job of jobs.slice(0, 6)) {
    lines.push(`*${job.title}* @ ${job.company} (${job.matchScore}% match)`);
    if (job.location) lines.push(`Location: ${job.location}`);
    if (job.contactName) {
      lines.push(`Contact: ${job.contactName}${job.contactRole ? ` (${job.contactRole})` : ""}`);
    }
    if (job.contactEmail) lines.push(`Email: ${job.contactEmail}`);
    if (job.contactWhatsapp) lines.push(`WhatsApp/Phone: ${job.contactWhatsapp}`);
    lines.push(`Apply: ${job.applyUrl}`);
    lines.push("");
  }

  if (jobs.length > 6) {
    lines.push(`+ ${jobs.length - 6} more jobs & ready email drafts in your dashboard.`);
  } else {
    lines.push("Email outreach drafts are ready for review in your Draft Studio.");
  }

  return lines.join("\n").trim();
}

export async function sendWhatsappMessage(
  user: Pick<UserRow, "whatsappNumber" | "whatsappProvider" | "whatsappApiKey" | "whatsappExtra">,
  message: string
): Promise<WhatsappSendResult> {
  const phone = (user.whatsappNumber || "").trim();
  const provider = user.whatsappProvider || "none";
  const apiKey = (user.whatsappApiKey || "").trim();

  if (!phone || provider === "none") {
    return {
      ok: false,
      provider,
      detail: "WhatsApp notifications not configured in Settings.",
    };
  }

  // 1. Free CallMeBot WhatsApp API
  if (provider === "callmebot") {
    if (!apiKey) {
      return { ok: false, provider, detail: "Missing CallMeBot API key." };
    }
    const cleanPhone = phone.replace(/\D/g, "");
    try {
      const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
        cleanPhone
      )}&text=${encodeURIComponent(message)}&apikey=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
      const text = await res.text();
      if (res.ok && !/error/i.test(text)) {
        return { ok: true, provider, detail: "Sent via CallMeBot free WhatsApp API." };
      }
      return { ok: false, provider, detail: `CallMeBot response: ${text.slice(0, 160)}` };
    } catch (err) {
      return {
        ok: false,
        provider,
        detail: err instanceof Error ? err.message : "CallMeBot request failed",
      };
    }
  }

  // 2. Meta WhatsApp Cloud API (Free tier available)
  if (provider === "meta_cloud") {
    let extra: { phoneNumberId?: string } = {};
    try {
      extra = JSON.parse(user.whatsappExtra || "{}");
    } catch {
      extra = {};
    }
    if (!apiKey || !extra.phoneNumberId) {
      return {
        ok: false,
        provider,
        detail: "Missing Meta access token or Phone Number ID.",
      };
    }
    try {
      const toDigits = phone.replace(/\D/g, "");
      const res = await fetch(
        `https://graph.facebook.com/v20.0/${encodeURIComponent(extra.phoneNumberId)}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: toDigits,
            type: "text",
            text: { body: message.slice(0, 4000) },
          }),
          signal: AbortSignal.timeout(10000),
        }
      );
      if (res.ok) {
        return { ok: true, provider, detail: "Sent via Meta WhatsApp Cloud API." };
      }
      const errText = await res.text();
      return { ok: false, provider, detail: `Meta API error: ${errText.slice(0, 200)}` };
    } catch (err) {
      return {
        ok: false,
        provider,
        detail: err instanceof Error ? err.message : "Meta API request failed",
      };
    }
  }

  // 3. Twilio WhatsApp
  if (provider === "twilio") {
    let extra: { accountSid?: string; fromNumber?: string } = {};
    try {
      extra = JSON.parse(user.whatsappExtra || "{}");
    } catch {
      extra = {};
    }
    if (!apiKey || !extra.accountSid || !extra.fromNumber) {
      return {
        ok: false,
        provider,
        detail: "Missing Twilio Account SID, Auth Token, or From number.",
      };
    }
    try {
      const auth = Buffer.from(`${extra.accountSid}:${apiKey}`).toString("base64");
      const toWa = phone.startsWith("whatsapp:") ? phone : `whatsapp:${phone}`;
      const fromWa = extra.fromNumber.startsWith("whatsapp:")
        ? extra.fromNumber
        : `whatsapp:${extra.fromNumber}`;
      const body = new URLSearchParams({
        To: toWa,
        From: fromWa,
        Body: message.slice(0, 1500),
      });
      const res = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(
          extra.accountSid
        )}/Messages.json`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: body.toString(),
          signal: AbortSignal.timeout(10000),
        }
      );
      if (res.ok) {
        return { ok: true, provider, detail: "Sent via Twilio WhatsApp." };
      }
      const errText = await res.text();
      return { ok: false, provider, detail: `Twilio error: ${errText.slice(0, 200)}` };
    } catch (err) {
      return {
        ok: false,
        provider,
        detail: err instanceof Error ? err.message : "Twilio request failed",
      };
    }
  }

  return { ok: false, provider, detail: "Unsupported WhatsApp provider." };
}

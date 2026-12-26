import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sendWhatsappMessage } from "@/lib/notifications/whatsapp";
import { pushDraftToGmailImap, sendEmailViaUserOrPlatform } from "@/lib/notifications/email";
import { syncJobsToGoogleSheetsWebhook } from "@/lib/notifications/sheets";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json()) as { channel?: "whatsapp" | "email" | "gmail_draft" | "sheets" };
  const channel = body.channel;

  if (channel === "whatsapp") {
    const res = await sendWhatsappMessage(
      user,
      `JobFinder Radar test alert for ${user.name}! Your WhatsApp notifications are connected.`
    );
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  if (channel === "email") {
    const target = user.notifyEmail || user.email;
    const res = await sendEmailViaUserOrPlatform(user, {
      to: target,
      subject: "JobFinder Radar — Test Email Alert",
      text: `Hi ${user.name},\n\nYour JobFinder Radar email delivery is working!`,
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  if (channel === "gmail_draft") {
    const res = await pushDraftToGmailImap(user, {
      toEmail: user.email,
      subject: "[Test] JobFinder Radar Prepared Draft",
      body: `Hi,\n\nThis is a test outreach draft created by JobFinder Radar in your Gmail Drafts folder.\n\nBest,\n${user.name}`,
    });
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  if (channel === "sheets") {
    const res = await syncJobsToGoogleSheetsWebhook(user.sheetsWebhookUrl, [
      {
        id: "test",
        userId: user.id,
        roleProfileId: null,
        externalKey: "test",
        title: "Sample Founding Engineer",
        company: "Acme AI",
        companyDomain: "acme.ai",
        companyUrl: "https://acme.ai",
        location: "Remote",
        remote: 1,
        salary: "$140k-$180k",
        source: "Test Sync",
        applyUrl: "https://acme.ai/careers",
        descriptionSnippet: "Test row from JobFinder Radar",
        tags: "[]",
        matchScore: 95,
        matchReasons: "[]",
        contactName: "Jane Founder",
        contactRole: "Co-Founder & CEO",
        contactEmail: "jane@acme.ai",
        contactEmailSource: "job_post",
        contactEmailConfidence: 95,
        allEmails: "[]",
        contactWhatsapp: "+14155550101",
        allPhones: "[]",
        contactLinkedin: "",
        contactTwitter: "",
        status: "drafted",
        notes: "",
        postedAt: "",
        discoveredAt: new Date().toISOString(),
      },
    ]);
    return NextResponse.json(res, { status: res.ok ? 200 : 400 });
  }

  return NextResponse.json({ error: "Unknown channel" }, { status: 400 });
}

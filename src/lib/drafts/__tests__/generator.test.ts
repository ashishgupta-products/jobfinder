import { describe, expect, it } from "vitest";
import {
  buildGmailComposeUrl,
  buildWhatsappChatUrl,
  generateTemplateDraft,
} from "../generator";

describe("draft generator", () => {
  it("builds personalized outreach draft with founder greeting and links", () => {
    const draft = generateTemplateDraft(
      {
        name: "Ashish Gupta",
        email: "ashish@example.com",
        headline: "Full-Stack Engineer (React, Next.js, Node.js)",
        yearsExperience: "4+",
        skills: "TypeScript, React, Next.js, Node.js",
        availability: "Immediate",
        resumeSummary: "Built distributed web platforms serving 100k users.",
        portfolioUrl: "https://github.com/ashish",
        linkedinUrl: "https://linkedin.com/in/ashish",
      },
      {
        title: "Founding Engineer",
        company: "NovaLabs",
        contactName: "Priya Sharma",
        contactRole: "Co-Founder",
        descriptionSnippet: "Hiring founding engineer",
        applyUrl: "https://novalabs.io",
        tags: "[]",
      }
    );

    expect(draft.subject).toContain("Founding Engineer at NovaLabs");
    expect(draft.body).toContain("Hi Priya,");
    expect(draft.body).toContain("https://github.com/ashish");
  });

  it("builds valid Gmail compose and WhatsApp chat URLs", () => {
    const gmail = buildGmailComposeUrl({
      to: "priya@novalabs.io",
      subject: "Hello",
      body: "Test body",
    });
    expect(gmail).toContain("https://mail.google.com/mail/");
    expect(gmail).toContain("to=priya%40novalabs.io");

    const wa = buildWhatsappChatUrl("+91 98765 43210", "Hi Priya");
    expect(wa).toBe("https://wa.me/919876543210?text=Hi%20Priya");
  });
});

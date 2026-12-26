import { describe, expect, it } from "vitest";
import {
  cleanDomain,
  enrichJobContacts,
  extractEmailsFromText,
  extractFounderFromText,
  extractPhonesFromText,
  stripHtmlToText,
} from "../contactExtractor";
import type { RawJobListing } from "../types";

describe("contactExtractor", () => {
  it("extracts valid emails and ignores noreply/noise domains", () => {
    const emails = extractEmailsFromText(
      "Contact founder@coolstartup.io or noreply@coolstartup.io or errors@sentry.io or jane.doe@coolstartup.io"
    );
    expect(emails).toEqual(["founder@coolstartup.io", "jane.doe@coolstartup.io"]);
  });

  it("extracts wa.me and WhatsApp phone numbers accurately while ignoring dates", () => {
    const phones = extractPhonesFromText(
      "Posted 20261224. Message me on WhatsApp: +91 98765 43210 or via https://wa.me/14155550199",
      "job_post"
    );
    const numbers = phones.map((p) => p.number);
    expect(numbers).toContain("+14155550199");
    expect(numbers).toContain("+919876543210");
    expect(phones.every((p) => p.isWhatsapp)).toBe(true);
  });

  it("extracts founder name and role from job post text", () => {
    const founder = extractFounderFromText(
      "Hi HN! I'm Alex Mercer, Co-Founder & CEO at NovaLabs. Reach out directly!"
    );
    expect(founder.name).toBe("Alex Mercer");
    expect(founder.role).toMatch(/Co-Founder/i);
  });

  it("enriches contacts from job listing without network crawling", async () => {
    const job: RawJobListing = {
      externalKey: "hn-123",
      title: "Founding Engineer",
      company: "NovaLabs",
      companyUrl: "https://novalabs.example",
      location: "Remote",
      remote: true,
      source: "Hacker News Hiring",
      applyUrl: "https://news.ycombinator.com/item?id=123",
      descriptionText:
        "Co-Founder: Priya Sharma. Email priya@novalabs.io or WhatsApp +91 98111 22333. https://linkedin.com/in/priyasharma",
      tags: ["startup"],
    };

    const contacts = await enrichJobContacts(job, { crawlWebsite: false });
    expect(contacts.contactName).toBe("Priya Sharma");
    expect(contacts.contactEmail).toBe("priya@novalabs.io");
    expect(contacts.contactEmailSource).toBe("job_post");
    expect(contacts.contactWhatsapp).toBe("+919811122333");
    expect(contacts.contactLinkedin).toBe("https://linkedin.com/in/priyasharma");
  });

  it("ignores job board subdomains and avoids glued block-tag email suffixes", () => {
    expect(cleanDomain("https://in.linkedin.com/jobs/view/123")).toBe("");
    expect(cleanDomain("https://jobs.lever.co/acme/123")).toBe("");
    expect(cleanDomain("https://miko.ai/about")).toBe("miko.ai");

    const text = stripHtmlToText("<p>Reach us at talent@veeva.com</p><p>Please apply now.</p>");
    expect(extractEmailsFromText(text)).toEqual(["talent@veeva.com"]);
  });
});

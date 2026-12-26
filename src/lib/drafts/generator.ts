import type { JobRow, UserRow } from "@/db/schema";

export interface GeneratedDraft {
  subject: string;
  body: string;
}

export function buildGmailComposeUrl(params: {
  to?: string | null;
  subject: string;
  body: string;
}): string {
  const url = new URL("https://mail.google.com/mail/");
  url.searchParams.set("view", "cm");
  url.searchParams.set("fs", "1");
  if (params.to) url.searchParams.set("to", params.to);
  url.searchParams.set("su", params.subject);
  url.searchParams.set("body", params.body);
  return url.toString();
}

export function buildMailtoUrl(params: {
  to?: string | null;
  subject: string;
  body: string;
}): string {
  const to = encodeURIComponent(params.to || "");
  const su = encodeURIComponent(params.subject);
  const body = encodeURIComponent(params.body);
  return `mailto:${to}?subject=${su}&body=${body}`;
}

export function buildWhatsappChatUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function generateTemplateDraft(
  user: Pick<
    UserRow,
    | "name"
    | "email"
    | "headline"
    | "yearsExperience"
    | "skills"
    | "availability"
    | "resumeSummary"
    | "portfolioUrl"
    | "linkedinUrl"
  >,
  job: Pick<
    JobRow,
    "title" | "company" | "contactName" | "contactRole" | "descriptionSnippet" | "applyUrl" | "tags"
  >
): GeneratedDraft {
  const firstName = job.contactName
    ? job.contactName.split(/\s+/)[0]
    : "";
  const greeting = firstName ? `Hi ${firstName},` : `Hi ${job.company} team,`;

  const roleHighlight = user.headline?.trim()
    ? user.headline.trim()
    : "a builder focused on shipping reliable, high-impact products";

  const expPhrase = user.yearsExperience?.trim()
    ? ` with ${user.yearsExperience.trim()} years of experience`
    : "";

  const skillsPhrase = user.skills?.trim()
    ? `\nCore stack: ${user.skills.trim()}.`
    : "";

  const availabilityPhrase = user.availability?.trim()
    ? `\nAvailability: ${user.availability.trim()}.`
    : "";

  const summaryBlock = user.resumeSummary?.trim()
    ? user.resumeSummary.trim()
    : `I have hands-on experience delivering end-to-end systems that align closely with what you are building for the ${job.title} role.`;

  const links: string[] = [];
  if (user.portfolioUrl?.trim()) links.push(`Portfolio / GitHub: ${user.portfolioUrl.trim()}`);
  if (user.linkedinUrl?.trim()) links.push(`LinkedIn: ${user.linkedinUrl.trim()}`);

  const linksBlock = links.length > 0 ? `\n${links.join("\n")}\n` : "";

  const subject = `${job.title} at ${job.company} — ${user.name}`;

  const body = `${greeting}

I came across the ${job.title} opening at ${job.company} and wanted to reach out directly.

I'm ${user.name}, ${roleHighlight}${expPhrase}. ${summaryBlock}${skillsPhrase}${availabilityPhrase}
${linksBlock}
I'd love to share how I can contribute right away and jump on a quick 15-minute call this week if you're still hiring for this role.

Best regards,
${user.name}
${user.email}`;

  return { subject, body };
}

export async function generateOutreachDraft(
  user: Pick<
    UserRow,
    | "name"
    | "email"
    | "headline"
    | "yearsExperience"
    | "skills"
    | "availability"
    | "resumeSummary"
    | "portfolioUrl"
    | "linkedinUrl"
    | "aiProvider"
    | "aiApiKey"
  >,
  job: Pick<
    JobRow,
    "title" | "company" | "contactName" | "contactRole" | "descriptionSnippet" | "applyUrl" | "tags"
  >
): Promise<GeneratedDraft> {
  const provider = user.aiProvider || "template";
  const apiKey =
    user.aiApiKey ||
    (provider === "gemini"
      ? process.env.GEMINI_API_KEY
      : provider === "openai"
      ? process.env.OPENAI_API_KEY
      : "");

  if (provider === "openai" && apiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'Write a concise, genuine, high-converting cold job outreach email (under 150 words). Return JSON: {"subject": string, "body": string}.',
            },
            {
              role: "user",
              content: JSON.stringify({
                candidate: {
                  name: user.name,
                  headline: user.headline,
                  summary: user.resumeSummary,
                  portfolio: user.portfolioUrl,
                  linkedin: user.linkedinUrl,
                },
                job: {
                  title: job.title,
                  company: job.company,
                  contactName: job.contactName,
                  contactRole: job.contactRole,
                  snippet: (job.descriptionSnippet || "").slice(0, 600),
                },
              }),
            },
          ],
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const raw = data.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw) as { subject?: string; body?: string };
          if (parsed.subject && parsed.body) {
            return { subject: parsed.subject, body: parsed.body };
          }
        }
      }
    } catch {
      // Fallback to template
    }
  }

  if (provider === "gemini" && apiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            generationConfig: { responseMimeType: "application/json" },
            contents: [
              {
                parts: [
                  {
                    text: `Write a concise, genuine job outreach email (<150 words) returning JSON {"subject": string, "body": string}. Candidate: ${user.name} (${user.headline}). Summary: ${user.resumeSummary}. Portfolio: ${user.portfolioUrl}. LinkedIn: ${user.linkedinUrl}. Job: ${job.title} at ${job.company}. Contact: ${job.contactName || "Hiring Team"} (${job.contactRole || ""}). Snippet: ${(job.descriptionSnippet || "").slice(0, 500)}`,
                  },
                ],
              },
            ],
          }),
          signal: AbortSignal.timeout(10000),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = JSON.parse(raw) as { subject?: string; body?: string };
          if (parsed.subject && parsed.body) {
            return { subject: parsed.subject, body: parsed.body };
          }
        }
      }
    } catch {
      // Fallback to template
    }
  }

  return generateTemplateDraft(user, job);
}

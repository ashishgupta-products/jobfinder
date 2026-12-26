import * as cheerio from "cheerio";
import dns from "dns/promises";
import type { EmailCandidate, ExtractedContacts, PhoneCandidate, RawJobListing } from "./types";

const IGNORED_EMAIL_DOMAINS = new Set([
  "example.com",
  "example.org",
  "sentry.io",
  "wixpress.com",
  "w3.org",
  "schema.org",
  "cloudflare.com",
  "google.com",
  "googleusercontent.com",
  "apple.com",
  "gravatar.com",
  "github.com",
  "linkedin.com",
  "twitter.com",
  "x.com",
  "facebook.com",
  "instagram.com",
  "greenhouse.io",
  "lever.co",
  "ashbyhq.com",
  "workable.com",
  "ycombinator.com",
  "remoteok.com",
  "remotive.com",
  "internshala.com",
  "naukri.com",
  "wellfound.com",
]);

const IGNORED_EMAIL_PREFIXES = [
  "noreply@",
  "no-reply@",
  "donotreply@",
  "mailer-daemon@",
  "support@sentry",
  "privacy@",
  "dmca@",
  "abuse@",
];

const JOB_BOARD_AND_DIRECTORY_DOMAINS = [
  "remoteok.com",
  "remotive.com",
  "arbeitnow.com",
  "themuse.com",
  "news.ycombinator.com",
  "ycombinator.com",
  "greenhouse.io",
  "lever.co",
  "ashbyhq.com",
  "linkedin.com",
  "indeed.com",
  "glassdoor.com",
  "wellfound.com",
  "angel.co",
  "naukri.com",
  "internshala.com",
  "wikipedia.org",
  "crunchbase.com",
  "pitchbook.com",
  "bloomberg.com",
  "forbes.com",
  "youtube.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "github.com",
  "ambitionbox.com",
  "ziprecruiter.com",
  "monster.com",
  "simplyhired.com",
];

const BAD_TLDS = new Set(["please", "additional", "contact", "apply", "email", "click", "mailto"]);

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

export function isIgnoredDomain(host: string): boolean {
  const h = host.replace(/^www\./, "").toLowerCase();
  return JOB_BOARD_AND_DIRECTORY_DOMAINS.some((d) => h === d || h.endsWith(`.${d}`));
}

export function cleanDomain(urlOrDomain: string | undefined): string {
  if (!urlOrDomain) return "";
  try {
    const withProto = urlOrDomain.startsWith("http") ? urlOrDomain : `https://${urlOrDomain}`;
    const host = new URL(withProto).hostname.replace(/^www\./, "").toLowerCase();
    if (!host.includes(".") || isIgnoredDomain(host)) return "";
    const tld = host.split(".").pop() || "";
    if (tld.length < 2 || tld.length > 6 || BAD_TLDS.has(tld)) return "";
    return host;
  } catch {
    return "";
  }
}

export function stripHtmlToText(html: string): string {
  if (!html) return "";
  const spaced = html.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/td|\/tr|\/section|\/article)[^>]*>/gi, " ");
  return cheerio.load(spaced).text().replace(/\s+/g, " ").trim();
}

export function extractEmailsFromText(text: string): string[] {
  const regex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}(?![a-zA-Z])/g;
  const matches = text.match(regex) || [];
  const seen = new Set<string>();
  const valid: string[] = [];

  for (const raw of matches) {
    const email = raw.toLowerCase().replace(/^[.'"]|[.'"]$/g, "");
    const parts = email.split("@");
    if (parts.length !== 2) continue;
    const domain = parts[1];
    const tld = domain.split(".").pop() || "";
    if (
      IGNORED_EMAIL_DOMAINS.has(domain) ||
      BAD_TLDS.has(tld) ||
      IGNORED_EMAIL_PREFIXES.some((p) => email.startsWith(p)) ||
      /\.(png|jpg|jpeg|gif|svg|webp|css|js)$/i.test(email)
    ) {
      continue;
    }
    if (!seen.has(email)) {
      seen.add(email);
      valid.push(email);
    }
  }
  return valid;
}

export function normalizePhoneNumber(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return "";
  if (/^(19|20)\d{6,}$/.test(digits)) return "";
  if (/^0{5,}/.test(digits)) return "";
  return `+${digits}`;
}

export function extractPhonesFromText(
  text: string,
  source: "job_post" | "company_website"
): PhoneCandidate[] {
  const results: PhoneCandidate[] = [];
  const seen = new Set<string>();

  const waLinkRegex =
    /(?:wa\.me\/|api\.whatsapp\.com\/send\?[^"'\s]*phone=|whatsapp:\/\/send\?phone=)\+?(\d{10,15})/gi;
  let match: RegExpExecArray | null;
  while ((match = waLinkRegex.exec(text)) !== null) {
    const norm = `+${match[1]}`;
    if (!seen.has(norm)) {
      seen.add(norm);
      results.push({ number: norm, source, isWhatsapp: true });
    }
  }

  const waContextRegex =
    /(?:whatsapp|wa|ping|text|call|reach\s+out|contact)\s*(?:me|us|at|on|:|-)?\s*(\+\d[\d\s\-()]{8,18}\d)/gi;
  while ((match = waContextRegex.exec(text)) !== null) {
    const norm = normalizePhoneNumber(match[1]);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      results.push({ number: norm, source, isWhatsapp: true });
    }
  }

  const intlPhoneRegex = /(?:\+|tel:\+?)(\d{1,3}[\s.-]?\(?\d{2,5}\)?[\s.-]?\d{3,5}[\s.-]?\d{3,5})/g;
  while ((match = intlPhoneRegex.exec(text)) !== null) {
    const rawWithPlus = match[0].startsWith("tel:") ? match[0].slice(4) : match[0];
    const norm = normalizePhoneNumber(rawWithPlus);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      results.push({ number: norm, source, isWhatsapp: false });
    }
  }

  return results;
}

export function extractSocialLinks(text: string): { linkedin: string; twitter: string } {
  const linkedinPerson = text.match(/https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  const linkedinCompany = text.match(
    /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/company\/[a-zA-Z0-9_-]+/i
  );
  const twitterMatch = text.match(/https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/[a-zA-Z0-9_]{2,30}/i);
  return {
    linkedin: linkedinPerson?.[0] || linkedinCompany?.[0] || "",
    twitter: twitterMatch ? twitterMatch[0] : "",
  };
}

export function extractFounderFromText(text: string): { name: string; role: string } {
  const patterns: { regex: RegExp; defaultRole: string }[] = [
    {
      regex:
        /(?:[Ff]ounded\s+by|[Cc]o-?[Ff]ounder(?:\s*(?:&|and)\s*[Cc][EeTt][Oo])?|[Ff]ounder(?:\s*(?:&|and)\s*[Cc][EeTt][Oo])?|[Cc][Ee][Oo]|[Cc][Tt][Oo]|[Hh]iring\s+[Mm]anager)\s*[:\-–—]\s*([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){1,2})/,
      defaultRole: "Founder / Leadership",
    },
    {
      regex:
        /\b([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){1,2})\s*(?:,|\-|–|\||is\s+(?:the\s+)?)\s*([Cc]o-?[Ff]ounder(?:\s*(?:&|and)\s*(?:[Cc][EeTt][Oo]))?|[Ff]ounder(?:\s*(?:&|and)\s*(?:[Cc][EeTt][Oo]))?|[Cc][Ee][Oo]|[Cc][Tt][Oo]|[Hh]ead\s+of\s+[Ee]ngineering|[Hh]ead\s+of\s+[Pp]roduct|[Hh]iring\s+[Mm]anager|[Tt]alent\s+[Ll]ead)/,
      defaultRole: "Founder / Leadership",
    },
    {
      regex:
        /(?:I'm|I am|My name is)\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){1,2}),?\s+(?:the\s+)?([Cc]o-?[Ff]ounder|[Ff]ounder|[Cc][Ee][Oo]|[Cc][Tt][Oo]|[Ee]ngineering\s+[Ll]ead)/,
      defaultRole: "Founder",
    },
  ];

  const badFirstWords =
    /^(The|Our|We|You|This|That|Remote|Full|Senior|Junior|Staff|About|Contact|Meet|Join|Read|View|Privacy|Terms|Product|Engineering|Company|Team)\b/i;

  for (const { regex, defaultRole } of patterns) {
    const m = text.match(regex);
    if (m) {
      const candidateName = (m[1] || "").trim();
      const candidateRole = (m[2] || defaultRole).trim();
      if (
        candidateName.length >= 4 &&
        candidateName.length <= 40 &&
        !badFirstWords.test(candidateName)
      ) {
        return { name: candidateName, role: candidateRole };
      }
    }
  }
  return { name: "", role: "" };
}

function classifyEmailLabel(email: string, founderName: string): { label: string; bonus: number } {
  const local = email.split("@")[0].toLowerCase();
  if (local.includes("founder") || local.includes("ceo") || local.includes("cto")) {
    return { label: "Founder / Exec", bonus: 25 };
  }
  if (founderName) {
    const first = founderName.toLowerCase().split(/\s+/)[0];
    if (first && first.length >= 3 && local.includes(first)) {
      return { label: `Direct (${founderName})`, bonus: 30 };
    }
  }
  if (
    local.includes("jobs") ||
    local.includes("careers") ||
    local.includes("hiring") ||
    local.includes("talent") ||
    local.includes("recruit") ||
    local.includes("hr")
  ) {
    return { label: "Hiring / Careers", bonus: 15 };
  }
  if (local.includes("hello") || local.includes("team") || local.includes("contact") || local.includes("hi") || local.includes("info")) {
    return { label: "General / Team", bonus: 10 };
  }
  if (/^[a-z]{2,15}(\.[a-z]{2,15})?$/.test(local)) {
    return { label: "Personal / Direct", bonus: 22 };
  }
  return { label: "Company Email", bonus: 5 };
}

async function fetchHtmlQuick(url: string, timeoutMs = 4500): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "follow",
    });
    if (!res.ok) return "";
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return "";
    }
    const text = await res.text();
    return text.slice(0, 300_000);
  } catch {
    return "";
  }
}

async function hasMxRecord(domain: string): Promise<boolean> {
  if (!domain) return false;
  try {
    const records = await Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("MX timeout")), 2500)),
    ]);
    return Array.isArray(records) && records.length > 0;
  } catch {
    return false;
  }
}

interface BingRssHit {
  title: string;
  url: string;
  description: string;
}

async function fetchBingRss(query: string): Promise<BingRssHit[]> {
  try {
    const res = await fetch(
      `https://www.bing.com/search?format=rss&q=${encodeURIComponent(query)}`,
      {
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "application/rss+xml,application/xml,text/xml",
        },
        signal: AbortSignal.timeout(5500),
      }
    );
    if (!res.ok) return [];
    const xml = await res.text();
    if (!xml.includes("<item>")) return [];
    const $ = cheerio.load(xml, { xmlMode: true });
    const hits: BingRssHit[] = [];
    $("item").each((_, el) => {
      const title = $(el).find("title").text().trim();
      const url = $(el).find("link").text().trim();
      const description = $(el).find("description").text().trim();
      if (title && url.startsWith("http")) {
        hits.push({ title, url, description });
      }
    });
    return hits.slice(0, 8);
  } catch {
    return [];
  }
}

function cleanCompanyForSearch(company: string): string {
  return company
    .replace(/,?\s*\b(Inc\.?|LLC|Ltd\.?|Pvt\.?|Corp\.?|Limited|Technologies|Systems|Private)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function resolveCompanyDomainViaSearch(company: string): Promise<string> {
  const cleaned = cleanCompanyForSearch(company);
  if (!cleaned || cleaned.length < 2) return "";

  const hits = await fetchBingRss(`"${cleaned}" official website`);
  for (const h of hits) {
    const cand = cleanDomain(h.url);
    if (cand) return cand;
  }

  // Fallback: guess <slug>.com if MX exists
  const slug = cleaned.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (slug.length >= 3 && slug.length <= 25) {
    const com = `${slug}.com`;
    if (await hasMxRecord(com)) return com;
  }
  return "";
}

async function queryHunterIfConfigured(domain: string): Promise<EmailCandidate[]> {
  const key = process.env.HUNTER_API_KEY;
  if (!key || !domain) return [];
  try {
    const res = await fetch(
      `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}&limit=5&api_key=${encodeURIComponent(key)}`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      data?: { emails?: Array<{ value: string; position?: string; first_name?: string; last_name?: string; confidence?: number }> };
    };
    return (data.data?.emails || []).map((e) => ({
      email: e.value.toLowerCase(),
      source: "hunter" as const,
      label: [e.first_name, e.last_name, e.position].filter(Boolean).join(" ").trim() || "Hunter Verified",
      confidence: e.confidence ?? 80,
    }));
  } catch {
    return [];
  }
}

export async function enrichJobContacts(
  job: RawJobListing,
  options: { crawlWebsite?: boolean } = { crawlWebsite: true }
): Promise<ExtractedContacts> {
  let companyDomain =
    cleanDomain(job.companyDomain) || cleanDomain(job.companyUrl) || cleanDomain(job.applyUrl);
  let companyUrl =
    companyDomain && job.companyUrl && cleanDomain(job.companyUrl)
      ? job.companyUrl
      : companyDomain
      ? `https://${companyDomain}`
      : "";

  if (!companyDomain) {
    const urlMatches = job.descriptionText.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}/g) || [];
    for (const u of urlMatches) {
      const candidate = cleanDomain(u);
      if (candidate && !candidate.includes("youtu")) {
        companyDomain = candidate;
        companyUrl = `https://${candidate}`;
        break;
      }
    }
  }

  let contactName = job.hintContactName || "";
  let contactRole = job.hintContactRole || "";
  const postFounder = extractFounderFromText(job.descriptionText);
  if (!contactName && postFounder.name) {
    contactName = postFounder.name;
    contactRole = postFounder.role;
  }

  const emailMap = new Map<string, EmailCandidate>();
  const phoneMap = new Map<string, PhoneCandidate>();
  const socials = extractSocialLinks(job.descriptionText);
  if (job.hintContactLinkedin) {
    socials.linkedin = job.hintContactLinkedin;
  }

  // 1. From Job Post itself
  for (const em of extractEmailsFromText(job.descriptionText)) {
    const cls = classifyEmailLabel(em, contactName);
    emailMap.set(em, {
      email: em,
      source: "job_post",
      label: cls.label,
      confidence: Math.min(98, 70 + cls.bonus),
    });
    if (!companyDomain) {
      const emDomain = em.split("@")[1];
      if (
        emDomain &&
        !["gmail.com", "yahoo.com", "outlook.com", "proton.me", "icloud.com"].includes(emDomain)
      ) {
        companyDomain = cleanDomain(emDomain);
        if (companyDomain) companyUrl = `https://${companyDomain}`;
      }
    }
  }
  for (const ph of extractPhonesFromText(job.descriptionText, "job_post")) {
    phoneMap.set(ph.number, ph);
  }

  // 2. Resolve Company Domain if still unknown (e.g. LinkedIn / Naukri / Internshala / RemoteOK posts)
  if (options.crawlWebsite && !companyDomain && job.company) {
    companyDomain = await resolveCompanyDomainViaSearch(job.company);
    if (companyDomain) {
      companyUrl = `https://${companyDomain}`;
    }
  }

  // 3. Crawl company website (homepage + /about + /contact + /team)
  if (options.crawlWebsite && companyDomain) {
    const pagesToTry = [
      `https://${companyDomain}`,
      `https://${companyDomain}/about`,
      `https://${companyDomain}/contact`,
      `https://${companyDomain}/team`,
    ];
    const htmlPages = await Promise.all(pagesToTry.map((u) => fetchHtmlQuick(u, 4000)));
    for (const html of htmlPages) {
      if (!html) continue;
      const $ = cheerio.load(html);
      const textContent = stripHtmlToText(html);

      // Parse JSON-LD structured data for Organization / Person
      $('script[type="application/ld+json"]').each((_, el) => {
        const rawJson = $(el).text();
        if (!rawJson) return;
        for (const em of extractEmailsFromText(rawJson)) {
          if (!emailMap.has(em)) {
            const cls = classifyEmailLabel(em, contactName);
            emailMap.set(em, {
              email: em,
              source: "company_website",
              label: cls.label,
              confidence: Math.min(94, 68 + cls.bonus),
            });
          }
        }
        for (const ph of extractPhonesFromText(rawJson, "company_website")) {
          if (!phoneMap.has(ph.number) || ph.isWhatsapp) {
            phoneMap.set(ph.number, ph);
          }
        }
      });

      // Mailto & Tel & WhatsApp hrefs
      $("a[href]").each((_, el) => {
        const href = $(el).attr("href") || "";
        if (href.startsWith("mailto:")) {
          const clean = href.replace(/^mailto:/i, "").split("?")[0].trim().toLowerCase();
          for (const em of extractEmailsFromText(clean)) {
            if (!emailMap.has(em)) {
              const cls = classifyEmailLabel(em, contactName);
              emailMap.set(em, {
                email: em,
                source: "company_website",
                label: cls.label,
                confidence: Math.min(92, 65 + cls.bonus),
              });
            }
          }
        } else if (/wa\.me\/|whatsapp\.com\/send|tel:/i.test(href)) {
          for (const ph of extractPhonesFromText(href, "company_website")) {
            if (!phoneMap.has(ph.number) || ph.isWhatsapp) {
              phoneMap.set(ph.number, ph);
            }
          }
        } else if (!socials.linkedin && /linkedin\.com\/(?:in|company)\//i.test(href)) {
          socials.linkedin = href;
        } else if (!socials.twitter && /(?:twitter\.com|x\.com)\//i.test(href)) {
          socials.twitter = href;
        }
      });

      for (const em of extractEmailsFromText(textContent)) {
        if (!emailMap.has(em)) {
          const cls = classifyEmailLabel(em, contactName);
          emailMap.set(em, {
            email: em,
            source: "company_website",
            label: cls.label,
            confidence: Math.min(88, 60 + cls.bonus),
          });
        }
      }
      for (const ph of extractPhonesFromText(textContent, "company_website")) {
        if (!phoneMap.has(ph.number) || ph.isWhatsapp) {
          phoneMap.set(ph.number, ph);
        }
      }

      if (!contactName) {
        const siteFounder = extractFounderFromText(textContent);
        if (siteFounder.name) {
          contactName = siteFounder.name;
          contactRole = siteFounder.role;
        }
      }
    }
  }

  // 4. Bing Web Search for Founder / CEO & Public Contact Email / WhatsApp when missing
  if (
    options.crawlWebsite &&
    job.company &&
    (!contactName || emailMap.size === 0 || !socials.linkedin.includes("/in/"))
  ) {
    const cleanCo = cleanCompanyForSearch(job.company);
    if (cleanCo.length >= 2) {
      const queries = [
        contactName
          ? `"${contactName}" "${cleanCo}" linkedin`
          : `"${cleanCo}" founder OR CEO linkedin`,
        companyDomain
          ? `"@${companyDomain}" OR "${cleanCo}" careers email OR whatsapp`
          : `"${cleanCo}" "email" OR "careers@" OR "wa.me"`,
      ];
      const hitGroups = await Promise.all(queries.map((q) => fetchBingRss(q)));
      for (const hits of hitGroups) {
        for (const h of hits) {
          const combined = `${h.title}. ${h.description} ${h.url}`;

          if (!contactName) {
            // Check LinkedIn profile titles like "Bipul Sinha - Co-Founder & CEO at Rubrik | LinkedIn"
            const liTitle = h.title.match(
              /^([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){1,2})\s*[-–|]\s*([^|]*?(?:Founder|CEO|CTO|Chief Executive|Co-founder)[^|]*)/i
            );
            if (liTitle) {
              contactName = liTitle[1].trim();
              contactRole = liTitle[2].replace(/\s+at\s+.*$/i, "").trim().slice(0, 60);
            } else {
              const f = extractFounderFromText(combined);
              if (f.name) {
                contactName = f.name;
                contactRole = f.role;
              }
            }
          }

          if (!socials.linkedin.includes("/in/") && /linkedin\.com\/in\//i.test(h.url)) {
            socials.linkedin = h.url.split("?")[0];
          }

          for (const em of extractEmailsFromText(combined)) {
            if (!emailMap.has(em)) {
              const cls = classifyEmailLabel(em, contactName);
              emailMap.set(em, {
                email: em,
                source: "company_website",
                label: `${cls.label} (Web)`,
                confidence: Math.min(82, 55 + cls.bonus),
              });
            }
          }

          for (const ph of extractPhonesFromText(combined, "company_website")) {
            if (!phoneMap.has(ph.number) || ph.isWhatsapp) {
              phoneMap.set(ph.number, ph);
            }
          }
        }
      }
    }
  }

  // 5. Optional Hunter.io enrichment
  if (emailMap.size === 0 && companyDomain && process.env.HUNTER_API_KEY) {
    const hunterResults = await queryHunterIfConfigured(companyDomain);
    for (const h of hunterResults) {
      emailMap.set(h.email, h);
    }
  }

  // 6. Smart MX-verified Founder Email Pattern Inference
  if (emailMap.size === 0 && contactName && companyDomain) {
    const parts = contactName
      .toLowerCase()
      .replace(/[^a-z\s]/g, "")
      .trim()
      .split(/\s+/);
    if (parts.length >= 1 && parts[0].length >= 2) {
      const mxOk = await hasMxRecord(companyDomain);
      if (mxOk) {
        const first = parts[0];
        const last = parts.length > 1 ? parts[parts.length - 1] : "";
        const inferred = last
          ? [`${first}@${companyDomain}`, `${first}.${last}@${companyDomain}`]
          : [`${first}@${companyDomain}`];
        for (const em of inferred) {
          emailMap.set(em, {
            email: em,
            source: "mx_inferred",
            label: `Inferred (${contactName}, MX valid)`,
            confidence: 50,
          });
        }
      }
    }
  }

  // 7. Last resort: if companyDomain has valid MX and still zero emails found, check careers@ / hello@ fallback
  if (emailMap.size === 0 && companyDomain) {
    const mxOk = await hasMxRecord(companyDomain);
    if (mxOk) {
      emailMap.set(`careers@${companyDomain}`, {
        email: `careers@${companyDomain}`,
        source: "mx_inferred",
        label: "Inferred Hiring Inbox (MX valid)",
        confidence: 35,
      });
    }
  }

  const allEmails = Array.from(emailMap.values()).sort((a, b) => b.confidence - a.confidence);
  const allPhones = Array.from(phoneMap.values()).sort(
    (a, b) => Number(b.isWhatsapp) - Number(a.isWhatsapp)
  );

  const bestEmail = allEmails[0];
  const bestPhone = allPhones[0];

  return {
    contactName,
    contactRole,
    contactEmail: bestEmail?.email || "",
    contactEmailSource: bestEmail?.source || "none",
    contactEmailConfidence: bestEmail?.confidence || 0,
    allEmails,
    contactWhatsapp: bestPhone?.number || "",
    allPhones,
    contactLinkedin: socials.linkedin,
    contactTwitter: socials.twitter,
    companyDomain,
    companyUrl,
  };
}

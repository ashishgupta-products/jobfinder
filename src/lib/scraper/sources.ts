import * as cheerio from "cheerio";
import crypto from "crypto";
import type { JobSourceId, RawJobListing } from "./types";

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function stripHtml(html: string): string {
  if (!html) return "";
  const spaced = html.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/td|\/tr|\/section|\/article)[^>]*>/gi, " ");
  return cheerio.load(spaced).text().replace(/\s+/g, " ").trim();
}

function makeKey(source: string, unique: string): string {
  return crypto.createHash("sha256").update(`${source}:${unique}`).digest("hex").slice(0, 24);
}

async function fetchJson<T>(url: string, headers: Record<string, string> = {}): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
        ...headers,
      },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function fetchText(url: string, accept = "text/html,application/xhtml+xml"): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: accept,
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return "";
    return await res.text();
  } catch {
    return "";
  }
}

interface WebSearchHit {
  title: string;
  url: string;
  snippet: string;
}

async function searchWebViaEngine(query: string, limit = 15): Promise<WebSearchHit[]> {
  // 1. Optional Tavily API if configured
  if (process.env.TAVILY_API_KEY) {
    try {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query,
          max_results: limit,
        }),
        signal: AbortSignal.timeout(9000),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ title: string; url: string; content: string }>;
        };
        if (data.results?.length) {
          return data.results.map((r) => ({
            title: r.title,
            url: r.url,
            snippet: r.content,
          }));
        }
      }
    } catch {
      // fall through
    }
  }

  // 2. Bing RSS feed (fast, structured XML, reliable)
  const rssXml = await fetchText(
    `https://www.bing.com/search?format=rss&q=${encodeURIComponent(query)}`,
    "application/rss+xml,application/xml,text/xml"
  );
  if (rssXml && rssXml.includes("<item>")) {
    const $ = cheerio.load(rssXml, { xmlMode: true });
    const hits: WebSearchHit[] = [];
    $("item").each((_, el) => {
      const title = $(el).find("title").text().trim();
      const url = $(el).find("link").text().trim();
      const snippet = $(el).find("description").text().trim();
      if (title && url.startsWith("http")) {
        hits.push({ title, url, snippet });
      }
    });
    if (hits.length > 0) return hits.slice(0, limit);
  }

  // 3. DuckDuckGo HTML fallback
  const ddgHtml = await fetchText(
    `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`
  );
  if (!ddgHtml) return [];
  const $ = cheerio.load(ddgHtml);
  const hits: WebSearchHit[] = [];

  $(".result").each((_, el) => {
    const linkEl = $(el).find(".result__a");
    const title = linkEl.text().trim();
    const rawHref = linkEl.attr("href") || "";
    const snippet = $(el).find(".result__snippet").text().trim();
    if (!title || !rawHref) return;

    let actualUrl = rawHref;
    try {
      const parsed = new URL(rawHref, "https://duckduckgo.com");
      const uddg = parsed.searchParams.get("uddg");
      if (uddg) actualUrl = uddg;
    } catch {
      // ignore
    }
    if (actualUrl.startsWith("http")) {
      hits.push({ title, url: actualUrl, snippet });
    }
  });

  return hits.slice(0, limit);
}

function guessCompanyFromSearchTitle(title: string, fallback: string): { role: string; company: string } {
  // Common patterns: "Role - Company | LinkedIn", "Company hiring Role", "Role at Company"
  const cleaned = title
    .replace(/\s*\|\s*(LinkedIn|Naukri\.com|Internshala|Wellfound|AngelList).*$/i, "")
    .trim();

  const hiringMatch = cleaned.match(/^(.+?)\s+hiring\s+(.+?)(?:\s+in\s+.*)?$/i);
  if (hiringMatch) {
    return { company: hiringMatch[1].trim(), role: hiringMatch[2].trim() };
  }

  const atMatch = cleaned.match(/^(.+?)\s+(?:at|@|-)\s+([^|-]+)$/i);
  if (atMatch) {
    return { role: atMatch[1].trim(), company: atMatch[2].trim() };
  }

  return { role: cleaned.slice(0, 100), company: fallback };
}

export async function fetchLinkedInJobs(
  roleTitle: string,
  keywords: string,
  location: string
): Promise<RawJobListing[]> {
  const kw = [roleTitle, keywords.split(",")[0]?.trim()].filter(Boolean).join(" ");
  const loc = location.split(",")[0]?.trim() || "Worldwide";
  const results: RawJobListing[] = [];

  // 1. LinkedIn public guest job search endpoint
  const guestUrl = `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=${encodeURIComponent(
    kw
  )}&location=${encodeURIComponent(loc)}&start=0`;
  const html = await fetchText(guestUrl);

  if (html && html.includes("base-card")) {
    const $ = cheerio.load(html);
    const cards: RawJobListing[] = [];
    $("li").each((_, el) => {
      const title = $(el).find(".base-search-card__title").text().trim();
      const company = $(el).find(".base-search-card__subtitle").text().trim();
      const jobLoc = $(el).find(".job-search-card__location").text().trim();
      const link = $(el).find("a.base-card__full-link").attr("href")?.split("?")[0] || "";
      const posted = $(el).find("time").attr("datetime") || "";
      if (title && company && link) {
        cards.push({
          externalKey: makeKey("linkedin", link),
          title,
          company,
          location: jobLoc || loc,
          remote: /remote/i.test(`${title} ${jobLoc}`),
          source: "LinkedIn",
          applyUrl: link,
          descriptionText: `${title} at ${company} in ${jobLoc || loc}. Found on LinkedIn.`,
          tags: ["linkedin"],
          postedAt: posted,
        });
      }
    });

    // Fetch full job descriptions & poster/recruiter details for top 10 LinkedIn cards
    const topCards = cards.slice(0, 10);
    await Promise.all(
      topCards.map(async (card) => {
        const idMatch = card.applyUrl.match(/(\d{7,14})(?:\/?$)/);
        if (!idMatch) return;
        const detailHtml = await fetchText(
          `https://www.linkedin.com/jobs-guest/jobs/api/jobPosting/${idMatch[1]}`
        );
        if (!detailHtml) return;
        const $d = cheerio.load(detailHtml);
        const descHtml = $d(".description__text, .show-more-less-html__markup").html() || "";
        const descText = stripHtml(descHtml);
        const posterName = $d(".base-main-card__title, .message-the-recruiter__title")
          .first()
          .text()
          .trim();
        const posterRole = $d(".base-main-card__subtitle, .message-the-recruiter__subtitle")
          .first()
          .text()
          .trim();
        const posterHref =
          $d('a[href*="linkedin.com/in/"], .message-the-recruiter a, .base-main-card a')
            .first()
            .attr("href")
            ?.split("?")[0] || "";
        if (descText) card.descriptionText = descText;
        if (posterName && !posterName.toLowerCase().includes(card.company.toLowerCase())) {
          card.hintContactName = posterName;
          card.hintContactRole = posterRole || "Hiring Contact (LinkedIn)";
          if (posterHref && posterHref.includes("linkedin.com/in/")) {
            card.hintContactLinkedin = posterHref;
          }
        }
      })
    );
    results.push(...cards);
  }

  if (results.length > 0) return results.slice(0, 20);

  // 2. Site-scoped search fallback
  const hits = await searchWebViaEngine(
    `site:linkedin.com/jobs/view "${roleTitle}" ${keywords.split(",")[0]?.trim() || ""} ${loc}`,
    15
  );
  return hits.map((h) => {
    const parsed = guessCompanyFromSearchTitle(h.title, "LinkedIn Company");
    return {
      externalKey: makeKey("linkedin-web", h.url),
      title: parsed.role,
      company: parsed.company,
      location: /remote/i.test(`${h.title} ${h.snippet}`) ? "Remote" : loc,
      remote: /remote/i.test(`${h.title} ${h.snippet}`),
      source: "LinkedIn",
      applyUrl: h.url,
      descriptionText: `${h.title}. ${h.snippet}`,
      tags: ["linkedin"],
    };
  });
}

export async function fetchInternshalaJobs(
  roleTitle: string,
  keywords: string,
  location: string
): Promise<RawJobListing[]> {
  const isIntern = /intern/i.test(roleTitle);
  const slug = roleTitle
    .toLowerCase()
    .replace(/\bintern\b/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const targetUrl = isIntern
    ? `https://internshala.com/internships/${slug || "web-development"}-internship/`
    : `https://internshala.com/jobs/${slug || "software-development"}-jobs/`;

  const html = await fetchText(targetUrl);
  const results: RawJobListing[] = [];

  if (html && html.includes("individual_internship")) {
    const $ = cheerio.load(html);
    $(".individual_internship").each((_, el) => {
      const titleEl = $(el).find(".job-internship-name, .profile a").first();
      const title = titleEl.text().trim();
      const relHref = titleEl.attr("href") || $(el).attr("data-href") || "";
      const company = $(el).find(".company-name, .company_name").first().text().trim();
      const jobLoc = $(el).find(".locations span, .location_link").first().text().trim();
      const stipend = $(el).find(".stipend").first().text().trim();

      if (title && company) {
        const fullUrl = relHref.startsWith("http")
          ? relHref
          : `https://internshala.com${relHref.startsWith("/") ? relHref : `/${relHref}`}`;
        results.push({
          externalKey: makeKey("internshala", fullUrl || `${company}:${title}`),
          title,
          company,
          location: jobLoc || location || "India / Remote",
          remote: /work from home|remote/i.test(`${jobLoc} ${title}`),
          salary: stipend,
          source: "Internshala",
          applyUrl: fullUrl,
          descriptionText: `${title} at ${company}. Location: ${jobLoc}. Stipend/Salary: ${stipend}.`,
          tags: ["internshala", isIntern ? "internship" : "fresher"],
        });
      }
    });
  }

  if (results.length > 0) return results.slice(0, 20);

  // Fallback site-scoped search for Internshala
  const hits = await searchWebViaEngine(
    `site:internshala.com "${roleTitle}" ${keywords.split(",")[0]?.trim() || ""}`,
    15
  );
  return hits.map((h) => {
    const parsed = guessCompanyFromSearchTitle(h.title, "Internshala Startup");
    return {
      externalKey: makeKey("internshala-web", h.url),
      title: parsed.role,
      company: parsed.company,
      location: /work from home|remote/i.test(`${h.title} ${h.snippet}`)
        ? "Remote / Work From Home"
        : location || "India",
      remote: /work from home|remote/i.test(`${h.title} ${h.snippet}`),
      source: "Internshala",
      applyUrl: h.url,
      descriptionText: `${h.title}. ${h.snippet}`,
      tags: ["internshala"],
    };
  });
}

export async function fetchNaukriJobs(
  roleTitle: string,
  keywords: string,
  location: string
): Promise<RawJobListing[]> {
  const kw = [roleTitle, keywords.split(",")[0]?.trim()].filter(Boolean).join(" ");
  const loc = location.split(",")[0]?.trim() || "India";

  const hits = await searchWebViaEngine(
    `site:naukri.com/job-listings "${roleTitle}" ${kw} ${loc}`,
    15
  );
  return hits.map((h) => {
    const parsed = guessCompanyFromSearchTitle(h.title, "Naukri Employer");
    return {
      externalKey: makeKey("naukri", h.url),
      title: parsed.role,
      company: parsed.company,
      location: /remote/i.test(`${h.title} ${h.snippet}`) ? "Remote" : loc,
      remote: /remote/i.test(`${h.title} ${h.snippet}`),
      source: "Naukri",
      applyUrl: h.url,
      descriptionText: `${h.title}. ${h.snippet}`,
      tags: ["naukri"],
    };
  });
}

export async function fetchWellfoundJobs(
  roleTitle: string,
  keywords: string,
  location: string
): Promise<RawJobListing[]> {
  const kw = keywords.split(",")[0]?.trim() || "";
  const hits = await searchWebViaEngine(
    `site:wellfound.com "${roleTitle}" ${kw} jobs`,
    15
  );
  return hits.map((h) => {
    const parsed = guessCompanyFromSearchTitle(h.title, "Wellfound Startup");
    return {
      externalKey: makeKey("wellfound", h.url),
      title: parsed.role,
      company: parsed.company,
      location: /remote/i.test(`${h.title} ${h.snippet}`) ? "Remote" : location || "Startup",
      remote: /remote/i.test(`${h.title} ${h.snippet}`),
      source: "Wellfound",
      applyUrl: h.url,
      descriptionText: `${h.title}. ${h.snippet}`,
      tags: ["wellfound", "startup"],
    };
  });
}

export async function fetchRemoteOkJobs(): Promise<RawJobListing[]> {
  type RemoteOkItem = {
    id?: string;
    slug?: string;
    position?: string;
    company?: string;
    location?: string;
    tags?: string[];
    description?: string;
    url?: string;
    apply_url?: string;
    salary_min?: number;
    salary_max?: number;
    date?: string;
  };
  const data = await fetchJson<RemoteOkItem[]>("https://remoteok.com/api");
  if (!Array.isArray(data)) return [];
  return data
    .slice(1, 60)
    .filter((item) => item.position && item.company)
    .map((item) => {
      const url = item.apply_url || item.url || `https://remoteok.com/remote-jobs/${item.slug || item.id}`;
      const salary =
        item.salary_min && item.salary_max
          ? `$${Math.round(item.salary_min / 1000)}k-$${Math.round(item.salary_max / 1000)}k`
          : "";
      return {
        externalKey: makeKey("remoteok", String(item.id || url)),
        title: item.position || "",
        company: item.company || "",
        location: item.location || "Remote",
        remote: true,
        salary,
        source: "RemoteOK",
        applyUrl: url,
        descriptionText: stripHtml(item.description || ""),
        tags: Array.isArray(item.tags) ? item.tags : [],
        postedAt: item.date || "",
      };
    });
}

export async function fetchRemotiveJobs(query: string): Promise<RawJobListing[]> {
  type RemotiveResponse = {
    jobs?: Array<{
      id: number;
      url: string;
      title: string;
      company_name: string;
      category?: string;
      tags?: string[];
      candidate_required_location?: string;
      salary?: string;
      description?: string;
      publication_date?: string;
    }>;
  };
  const encoded = encodeURIComponent(query.split(/\s+/).slice(0, 2).join(" "));
  const data = await fetchJson<RemotiveResponse>(`https://remotive.com/api/remote-jobs?search=${encoded}&limit=40`);
  if (!data?.jobs) return [];
  return data.jobs.map((j) => ({
    externalKey: makeKey("remotive", String(j.id)),
    title: j.title,
    company: j.company_name,
    location: j.candidate_required_location || "Remote",
    remote: true,
    salary: j.salary || "",
    source: "Remotive",
    applyUrl: j.url,
    descriptionText: stripHtml(j.description || ""),
    tags: [...(j.tags || []), j.category || ""].filter(Boolean),
    postedAt: j.publication_date || "",
  }));
}

export async function fetchArbeitnowJobs(): Promise<RawJobListing[]> {
  type ArbeitnowResponse = {
    data?: Array<{
      slug: string;
      company_name: string;
      title: string;
      description: string;
      remote: boolean;
      url: string;
      tags?: string[];
      location?: string;
      created_at?: number;
    }>;
  };
  const data = await fetchJson<ArbeitnowResponse>("https://www.arbeitnow.com/api/job-board-api");
  if (!data?.data) return [];
  return data.data.slice(0, 50).map((j) => ({
    externalKey: makeKey("arbeitnow", j.slug || j.url),
    title: j.title,
    company: j.company_name,
    location: j.location || (j.remote ? "Remote" : "Unspecified"),
    remote: Boolean(j.remote),
    salary: "",
    source: "Arbeitnow",
    applyUrl: j.url,
    descriptionText: stripHtml(j.description || ""),
    tags: j.tags || [],
    postedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : "",
  }));
}

export async function fetchTheMuseJobs(query: string): Promise<RawJobListing[]> {
  type MuseResponse = {
    results?: Array<{
      id: number;
      name: string;
      contents: string;
      publication_date: string;
      refs?: { landing_page?: string };
      company?: { name?: string };
      locations?: Array<{ name?: string }>;
      categories?: Array<{ name?: string }>;
    }>;
  };
  const data = await fetchJson<MuseResponse>("https://www.themuse.com/api/public/jobs?page=1");
  if (!data?.results) return [];
  const qLower = query.toLowerCase().split(/\s+/)[0] || "";
  return data.results
    .filter((r) => !qLower || r.name.toLowerCase().includes(qLower) || r.contents.toLowerCase().includes(qLower))
    .slice(0, 35)
    .map((r) => {
      const loc = r.locations?.map((l) => l.name).filter(Boolean).join(", ") || "Flexible";
      return {
        externalKey: makeKey("themuse", String(r.id)),
        title: r.name,
        company: r.company?.name || "Unknown Company",
        location: loc,
        remote: loc.toLowerCase().includes("remote") || loc.toLowerCase().includes("flexible"),
        salary: "",
        source: "The Muse",
        applyUrl: r.refs?.landing_page || `https://www.themuse.com/jobs/${r.id}`,
        descriptionText: stripHtml(r.contents || ""),
        tags: r.categories?.map((c) => c.name || "").filter(Boolean) || [],
        postedAt: r.publication_date || "",
      };
    });
}

export async function fetchHnWhoIsHiringJobs(): Promise<RawJobListing[]> {
  type HnSearch = {
    hits?: Array<{ objectID: string; title: string; created_at: string }>;
  };
  type HnItem = {
    id: number;
    children?: Array<{
      id: number;
      author?: string;
      text?: string;
      created_at?: string;
    }>;
  };

  const search = await fetchJson<HnSearch>(
    "https://hn.algolia.com/api/v1/search_by_date?query=Ask%20HN%20Who%20is%20hiring&tags=ask_hn&hitsPerPage=3"
  );
  const thread = search?.hits?.find((h) => /who is hiring/i.test(h.title)) || search?.hits?.[0];
  if (!thread) return [];

  const item = await fetchJson<HnItem>(`https://hn.algolia.com/api/v1/items/${thread.objectID}`);
  if (!item?.children) return [];

  const results: RawJobListing[] = [];
  for (const child of item.children.slice(0, 80)) {
    if (!child.text) continue;
    const text = stripHtml(child.text);
    if (text.length < 40) continue;

    const firstLine = text.split(/\n/)[0] || text.slice(0, 140);
    const segments = firstLine.split("|").map((s) => s.trim());
    const company = (segments[0] || "HN Startup").slice(0, 60);
    const role = (segments[1] || firstLine.slice(0, 70)).slice(0, 90);
    const location = segments.find((s) => /remote|onsite|hybrid|sf|nyc|london|india|europe|us/i.test(s)) || "Remote / Startup";

    const urlMatch = text.match(/https?:\/\/[^\s)<>"]+/);
    const companyUrl = urlMatch ? urlMatch[0] : "";

    results.push({
      externalKey: makeKey("hn", String(child.id)),
      title: role,
      company: company.replace(/^https?:\/\//, ""),
      companyUrl,
      location,
      remote: /remote/i.test(text),
      salary: (text.match(/\$[0-9]{2,3}k(?:\s*-\s*\$?[0-9]{2,3}k)?/i) || [""])[0],
      source: "Hacker News Hiring",
      applyUrl: `https://news.ycombinator.com/item?id=${child.id}`,
      descriptionText: text,
      tags: ["startup", "yc-hn"],
      postedAt: child.created_at || "",
    });
  }
  return results;
}

const DEFAULT_ATS_SLUGS = ["linear", "vercel", "supabase", "anthropic", "figma", "notion", "stripe", "posthog"];

export async function fetchAtsBoardJobs(companySlugsCsv?: string): Promise<RawJobListing[]> {
  const slugs = (companySlugsCsv || "")
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const targetSlugs = (slugs.length > 0 ? slugs : DEFAULT_ATS_SLUGS).slice(0, 10);

  const results: RawJobListing[] = [];

  await Promise.all(
    targetSlugs.map(async (slug) => {
      const gh = await fetchJson<{
        jobs?: Array<{
          id: number;
          title: string;
          absolute_url: string;
          location?: { name?: string };
          updated_at?: string;
        }>;
      }>(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs`);
      if (gh?.jobs?.length) {
        for (const j of gh.jobs.slice(0, 20)) {
          const loc = j.location?.name || "Flexible";
          results.push({
            externalKey: makeKey("greenhouse", `${slug}:${j.id}`),
            title: j.title,
            company: slug.charAt(0).toUpperCase() + slug.slice(1),
            companyDomain: `${slug}.com`,
            companyUrl: `https://${slug}.com`,
            location: loc,
            remote: /remote/i.test(loc),
            source: "Greenhouse ATS",
            applyUrl: j.absolute_url,
            descriptionText: `${j.title} at ${slug} (${loc})`,
            tags: ["greenhouse", slug],
            postedAt: j.updated_at || "",
          });
        }
        return;
      }

      const lever = await fetchJson<
        Array<{
          id: string;
          text: string;
          hostedUrl: string;
          descriptionPlain?: string;
          categories?: { location?: string; team?: string };
          createdAt?: number;
        }>
      >(`https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`);
      if (Array.isArray(lever) && lever.length) {
        for (const j of lever.slice(0, 20)) {
          const loc = j.categories?.location || "Flexible";
          results.push({
            externalKey: makeKey("lever", `${slug}:${j.id}`),
            title: j.text,
            company: slug.charAt(0).toUpperCase() + slug.slice(1),
            companyDomain: `${slug}.com`,
            companyUrl: `https://${slug}.com`,
            location: loc,
            remote: /remote/i.test(loc),
            source: "Lever ATS",
            applyUrl: j.hostedUrl,
            descriptionText: j.descriptionPlain || `${j.text} at ${slug}`,
            tags: ["lever", slug, j.categories?.team || ""].filter(Boolean),
            postedAt: j.createdAt ? new Date(j.createdAt).toISOString() : "",
          });
        }
        return;
      }

      const ashby = await fetchJson<{
        jobs?: Array<{
          id: string;
          title: string;
          jobUrl: string;
          location?: string;
          isRemote?: boolean;
          descriptionPlain?: string;
          publishedAt?: string;
        }>;
      }>(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`);
      if (ashby?.jobs?.length) {
        for (const j of ashby.jobs.slice(0, 20)) {
          const loc = j.location || (j.isRemote ? "Remote" : "Flexible");
          results.push({
            externalKey: makeKey("ashby", `${slug}:${j.id}`),
            title: j.title,
            company: slug.charAt(0).toUpperCase() + slug.slice(1),
            companyDomain: `${slug}.com`,
            companyUrl: `https://${slug}.com`,
            location: loc,
            remote: Boolean(j.isRemote) || /remote/i.test(loc),
            source: "Ashby ATS",
            applyUrl: j.jobUrl,
            descriptionText: j.descriptionPlain || `${j.title} at ${slug}`,
            tags: ["ashby", slug],
            postedAt: j.publishedAt || "",
          });
        }
      }
    })
  );

  return results;
}

export async function fetchWebSearchJobs(roleTitle: string, keywords: string, location: string): Promise<RawJobListing[]> {
  const queryParts = [
    `"${roleTitle}"`,
    keywords ? keywords.split(",")[0]?.trim() : "",
    location ? location.split(",")[0]?.trim() : "",
    "hiring OR careers OR apply",
  ]
    .filter(Boolean)
    .join(" ");

  const hits = await searchWebViaEngine(queryParts, 15);
  return hits.map((h) => {
    let host = "";
    try {
      host = new URL(h.url).hostname.replace(/^www\./, "");
    } catch {
      host = "web";
    }
    return {
      externalKey: makeKey("web-search", h.url),
      title: h.title.slice(0, 100),
      company: host.split(".")[0] || "Company",
      companyUrl: `https://${host}`,
      location: /remote/i.test(`${h.title} ${h.snippet}`) ? "Remote" : location || "Web",
      remote: /remote/i.test(`${h.title} ${h.snippet}`),
      source: "Web Search",
      applyUrl: h.url,
      descriptionText: `${h.title}. ${h.snippet}`,
      tags: ["web-search"],
    };
  });
}

export async function gatherJobsFromSources(params: {
  sources: JobSourceId[];
  roleTitle: string;
  keywords: string;
  locations: string;
  atsCompanies?: string;
}): Promise<RawJobListing[]> {
  const tasks: Promise<RawJobListing[]>[] = [];
  const sourceSet = new Set(params.sources);

  if (sourceSet.has("linkedin")) {
    tasks.push(fetchLinkedInJobs(params.roleTitle, params.keywords, params.locations));
  }
  if (sourceSet.has("naukri")) {
    tasks.push(fetchNaukriJobs(params.roleTitle, params.keywords, params.locations));
  }
  if (sourceSet.has("internshala")) {
    tasks.push(fetchInternshalaJobs(params.roleTitle, params.keywords, params.locations));
  }
  if (sourceSet.has("wellfound")) {
    tasks.push(fetchWellfoundJobs(params.roleTitle, params.keywords, params.locations));
  }
  if (sourceSet.has("web_search")) {
    tasks.push(fetchWebSearchJobs(params.roleTitle, params.keywords, params.locations));
  }
  if (sourceSet.has("hn_hiring")) tasks.push(fetchHnWhoIsHiringJobs());
  if (sourceSet.has("remoteok")) tasks.push(fetchRemoteOkJobs());
  if (sourceSet.has("remotive")) tasks.push(fetchRemotiveJobs(params.roleTitle));
  if (sourceSet.has("arbeitnow")) tasks.push(fetchArbeitnowJobs());
  if (sourceSet.has("themuse")) tasks.push(fetchTheMuseJobs(params.roleTitle));
  if (sourceSet.has("ats_boards")) tasks.push(fetchAtsBoardJobs(params.atsCompanies));

  const settled = await Promise.allSettled(tasks);
  const all: RawJobListing[] = [];
  const seenKeys = new Set<string>();

  for (const res of settled) {
    if (res.status === "fulfilled") {
      for (const job of res.value) {
        if (!seenKeys.has(job.externalKey)) {
          seenKeys.add(job.externalKey);
          all.push(job);
        }
      }
    }
  }
  return all;
}

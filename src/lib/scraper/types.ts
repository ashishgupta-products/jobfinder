export type JobSourceId =
  | "linkedin"
  | "naukri"
  | "internshala"
  | "wellfound"
  | "web_search"
  | "hn_hiring"
  | "remoteok"
  | "remotive"
  | "arbeitnow"
  | "themuse"
  | "ats_boards";

export const ALL_JOB_SOURCES: { id: JobSourceId; label: string; description: string }[] = [
  {
    id: "linkedin",
    label: "LinkedIn",
    description: "LinkedIn public job postings & hiring posts",
  },
  {
    id: "naukri",
    label: "Naukri",
    description: "Naukri.com roles across India (intern, fresher & experienced)",
  },
  {
    id: "internshala",
    label: "Internshala",
    description: "Internships & entry-level startup roles on Internshala",
  },
  {
    id: "wellfound",
    label: "Wellfound",
    description: "Startup jobs on Wellfound (AngelList) with founder discovery",
  },
  {
    id: "web_search",
    label: "Web Search",
    description: "Searches across the internet & company career pages",
  },
  {
    id: "hn_hiring",
    label: "Hacker News Who's Hiring",
    description: "Startup founders & CTOs posting directly with personal emails",
  },
  {
    id: "remoteok",
    label: "RemoteOK",
    description: "Global remote engineering, product, design & startup jobs",
  },
  {
    id: "remotive",
    label: "Remotive",
    description: "Curated remote tech & operations roles",
  },
  {
    id: "arbeitnow",
    label: "Arbeitnow",
    description: "Remote & international tech/startup job board",
  },
  {
    id: "themuse",
    label: "The Muse",
    description: "Company career roles across engineering, product & business",
  },
  {
    id: "ats_boards",
    label: "ATS Boards (Greenhouse / Lever / Ashby)",
    description: "Direct startup career boards by company slug",
  },
];

export const DEFAULT_JOB_SOURCES: JobSourceId[] = [
  "linkedin",
  "naukri",
  "internshala",
  "wellfound",
  "web_search",
  "hn_hiring",
  "remoteok",
];

export interface RawJobListing {
  externalKey: string;
  title: string;
  company: string;
  companyDomain?: string;
  companyUrl?: string;
  location: string;
  remote: boolean;
  salary?: string;
  source: string;
  applyUrl: string;
  descriptionText: string;
  tags: string[];
  postedAt?: string;
  hintContactName?: string;
  hintContactRole?: string;
  hintContactLinkedin?: string;
}

export interface EmailCandidate {
  email: string;
  source: "job_post" | "company_website" | "mx_inferred" | "hunter";
  label: string;
  confidence: number;
}

export interface PhoneCandidate {
  number: string;
  source: "job_post" | "company_website";
  isWhatsapp: boolean;
}

export interface ExtractedContacts {
  contactName: string;
  contactRole: string;
  contactEmail: string;
  contactEmailSource: "job_post" | "company_website" | "mx_inferred" | "hunter" | "none";
  contactEmailConfidence: number;
  allEmails: EmailCandidate[];
  contactWhatsapp: string;
  allPhones: PhoneCandidate[];
  contactLinkedin: string;
  contactTwitter: string;
  companyDomain: string;
  companyUrl: string;
}

export interface MatchResult {
  score: number;
  reasons: string[];
  excluded: boolean;
}

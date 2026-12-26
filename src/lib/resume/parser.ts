import mammoth from "mammoth";
import { extractText } from "unpdf";

export interface ParsedResumeProfile {
  name: string;
  email: string;
  phone: string;
  headline: string;
  desiredRole: string;
  yearsExperience: string;
  skills: string;
  resumeSummary: string;
  portfolioUrl: string;
  linkedinUrl: string;
  rawTextPreview: string;
}

const KNOWN_SKILLS = [
  "TypeScript",
  "JavaScript",
  "React",
  "Next.js",
  "Vue",
  "Angular",
  "Svelte",
  "Node.js",
  "Express",
  "NestJS",
  "Python",
  "Django",
  "FastAPI",
  "Flask",
  "Java",
  "Spring Boot",
  "Go",
  "Golang",
  "Rust",
  "C++",
  "C#",
  ".NET",
  "PHP",
  "Laravel",
  "Ruby",
  "Rails",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "SQLite",
  "GraphQL",
  "REST",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Azure",
  "Terraform",
  "CI/CD",
  "Git",
  "Linux",
  "Tailwind CSS",
  "HTML",
  "CSS",
  "Machine Learning",
  "PyTorch",
  "TensorFlow",
  "LLM",
  "RAG",
  "LangChain",
  "OpenAI",
  "Data Science",
  "Pandas",
  "Spark",
  "Kafka",
  "Microservices",
  "Figma",
  "UI/UX",
  "Product Management",
  "Agile",
  "Scrum",
  "SEO",
  "Growth Marketing",
  "Sales",
  "B2B SaaS",
  "React Native",
  "Flutter",
  "Swift",
  "Kotlin",
  "Android",
  "iOS",
];

const ROLE_PATTERNS: Array<{ regex: RegExp; title: string }> = [
  { regex: /\bfull[- ]?stack\s+(developer\s+)?intern\b/i, title: "Full Stack Developer Intern" },
  { regex: /\bfront[- ]?end\s+(developer\s+)?intern\b/i, title: "Frontend Developer Intern" },
  { regex: /\bback[- ]?end\s+(developer\s+)?intern\b/i, title: "Backend Developer Intern" },
  { regex: /\b(ai|ml|machine learning)\s+intern\b/i, title: "AI / Machine Learning Intern" },
  { regex: /\bdata\s+science\s+intern\b/i, title: "Data Science Intern" },
  { regex: /\bdata\s+analyst\s+intern\b/i, title: "Data Analyst Intern" },
  { regex: /\bproduct\s+management\s+intern\b/i, title: "Product Management Intern" },
  { regex: /\b(ui\/ux|design)\s+intern\b/i, title: "UI/UX Design Intern" },
  { regex: /\b(software|swe)\s+(engineer|developer)?\s*intern\b/i, title: "Software Engineer Intern" },
  { regex: /\b(staff|principal|lead)\s+(software|full[- ]?stack|backend|frontend)\s+engineer/i, title: "Engineering Manager" },
  { regex: /\bfounding\s+engineer\b/i, title: "Founding Engineer" },
  { regex: /\bfull[- ]?stack\s+(software\s+)?(engineer|developer)\b/i, title: "Full Stack Engineer" },
  { regex: /\bfront[- ]?end\s+(software\s+)?(engineer|developer)\b/i, title: "Frontend Engineer" },
  { regex: /\bback[- ]?end\s+(software\s+)?(engineer|developer)\b/i, title: "Backend Engineer" },
  { regex: /\b(ai|ml|machine learning)\s+engineer\b/i, title: "AI / ML Engineer" },
  { regex: /\bdevops\s+engineer\b|\bsre\b|\bsite reliability\b/i, title: "DevOps / SRE Engineer" },
  { regex: /\bmobile\s+(engineer|developer)\b|\b(ios|android|react native|flutter)\s+developer\b/i, title: "Mobile Engineer" },
  { regex: /\bdata\s+scientist\b/i, title: "Data Scientist" },
  { regex: /\bdata\s+engineer\b/i, title: "Data Engineer" },
  { regex: /\bproduct\s+manager\b/i, title: "Product Manager" },
  { regex: /\b(ui\/ux|product)\s+designer\b/i, title: "Product Designer" },
  { regex: /\bsoftware\s+(engineer|developer)\b/i, title: "Software Engineer" },
];

export async function extractResumeTextFromFile(
  fileName: string,
  buffer: Buffer
): Promise<string> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".pdf")) {
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    if (Array.isArray(result.text)) {
      return result.text.join("\n").trim();
    }
    return String(result.text || "").trim();
  }

  if (lower.endsWith(".docx")) {
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || "").trim();
  }

  if (lower.endsWith(".txt") || lower.endsWith(".md")) {
    return buffer.toString("utf-8").trim();
  }

  throw new Error("Unsupported file format. Please upload a PDF, DOCX, TXT, or MD resume.");
}

function mapYearsToBucket(years: number): string {
  if (years < 1) return "0-1";
  if (years < 3) return "1-3";
  if (years < 5) return "2-4";
  if (years < 8) return "4-7";
  return "7+";
}

export function parseResumeText(rawText: string): ParsedResumeProfile {
  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  const lines = normalized
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  // 1. Name (usually first short capitalized line without @ or http)
  let name = "";
  for (const line of lines.slice(0, 5)) {
    if (
      line.length >= 3 &&
      line.length <= 45 &&
      !line.includes("@") &&
      !line.includes("http") &&
      !/\d{4}/.test(line) &&
      /^[A-Za-z][A-Za-z\s.'-]+$/.test(line)
    ) {
      name = line;
      break;
    }
  }

  // 2. Email
  const emailMatch = normalized.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10}/);
  const email = emailMatch ? emailMatch[0].toLowerCase() : "";

  // 3. Phone / WhatsApp
  const phoneCandidates =
    normalized.match(/(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?){2,4}\d{3,5}/g) || [];
  let phone = "";
  for (const cand of phoneCandidates) {
    const digits = cand.replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 15 && !/^(19|20)\d{6,}$/.test(digits)) {
      phone = `+${digits}`;
      break;
    }
  }

  // 4. LinkedIn & Portfolio / GitHub
  const linkedinMatch = normalized.match(
    /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i
  );
  const linkedinUrl = linkedinMatch
    ? linkedinMatch[0].startsWith("http")
      ? linkedinMatch[0]
      : `https://${linkedinMatch[0]}`
    : "";

  const githubMatch = normalized.match(
    /(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+/i
  );
  let portfolioUrl = githubMatch
    ? githubMatch[0].startsWith("http")
      ? githubMatch[0]
      : `https://${githubMatch[0]}`
    : "";

  if (!portfolioUrl) {
    const urls = normalized.match(/https?:\/\/[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}[^\s)"]*/gi) || [];
    for (const u of urls) {
      if (!/linkedin\.com|twitter\.com|x\.com|mailto:/i.test(u)) {
        portfolioUrl = u;
        break;
      }
    }
  }

  // 5. Skills
  const foundSkills: string[] = [];
  const lowerAll = normalized.toLowerCase();
  for (const sk of KNOWN_SKILLS) {
    const escaped = sk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i");
    if (rx.test(lowerAll)) {
      foundSkills.push(sk);
    }
  }
  const skills = foundSkills.slice(0, 14).join(", ");

  // 6. Years of experience
  let yearsExperience = "2-4";
  const expExplicit = normalized.match(/(\d{1,2})\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/i);
  if (expExplicit) {
    yearsExperience = mapYearsToBucket(Number(expExplicit[1]));
  } else {
    const yearMatches = (normalized.match(/\b(20[0-2]\d|199\d)\b/g) || []).map(Number);
    if (yearMatches.length >= 2) {
      const minYr = Math.min(...yearMatches);
      const maxYr = Math.max(...yearMatches);
      const span = Math.max(0, Math.min(25, maxYr - minYr));
      if (span > 0) yearsExperience = mapYearsToBucket(span);
    }
  }

  // 7. Desired Role & Headline
  let desiredRole = "";
  for (const rp of ROLE_PATTERNS) {
    if (rp.regex.test(normalized)) {
      desiredRole = rp.title;
      break;
    }
  }
  if (!desiredRole) desiredRole = "Software Engineer";

  const topSkillsForHeadline = foundSkills.slice(0, 4).join(", ");
  const headline = topSkillsForHeadline
    ? `${desiredRole} | ${topSkillsForHeadline}`
    : desiredRole;

  // 8. Resume Summary (prefer Summary/About/Profile section, else concise overview of top lines)
  let resumeSummary = "";
  const summaryIdx = lines.findIndex((l) =>
    /^(summary|professional summary|about|about me|profile|objective)\b[:\-]?$/i.test(l)
  );
  if (summaryIdx !== -1 && summaryIdx + 1 < lines.length) {
    resumeSummary = lines
      .slice(summaryIdx + 1, summaryIdx + 5)
      .filter((l) => !/^(experience|education|skills|projects|work history)\b/i.test(l))
      .join(" ")
      .slice(0, 500);
  }
  if (!resumeSummary) {
    const bodyLines = lines
      .slice(1)
      .filter((l) => l.length > 35 && !l.includes("@") && !/^https?:\/\//i.test(l));
    resumeSummary = bodyLines.slice(0, 3).join(" ").slice(0, 450);
  }

  return {
    name,
    email,
    phone,
    headline,
    desiredRole,
    yearsExperience,
    skills,
    resumeSummary,
    portfolioUrl,
    linkedinUrl,
    rawTextPreview: normalized.slice(0, 1500),
  };
}

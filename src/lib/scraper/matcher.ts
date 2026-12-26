import type { RoleProfileRow } from "@/db/schema";
import type { MatchResult, RawJobListing } from "./types";

function tokenize(csv: string | null | undefined): string[] {
  if (!csv) return [];
  return csv
    .split(/[,;\n]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 2);
}

export function scoreJobMatch(job: RawJobListing, profile: RoleProfileRow): MatchResult {
  const titleLower = job.title.toLowerCase();
  const descLower = job.descriptionText.toLowerCase();
  const tagsLower = job.tags.map((t) => t.toLowerCase());
  const locationLower = job.location.toLowerCase();
  const combined = `${titleLower} ${tagsLower.join(" ")} ${descLower}`;

  const titleProfileLower = profile.title.toLowerCase();
  const excludes = tokenize(profile.excludeKeywords).filter(
    (ex) => !titleProfileLower.includes(ex)
  );
  for (const ex of excludes) {
    if (titleLower.includes(ex)) {
      return { score: 0, reasons: [`Excluded by keyword: ${ex}`], excluded: true };
    }
  }

  let score = 0;
  const reasons: string[] = [];

  // 1. Role title matching (up to 40 pts)
  const roleWords = profile.title
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !["and", "the", "for", "with", "role"].includes(w));

  if (roleWords.length > 0) {
    const matchedRoleWords = roleWords.filter((w) => titleLower.includes(w));
    if (matchedRoleWords.length > 0) {
      const ratio = matchedRoleWords.length / roleWords.length;
      const pts = Math.round(ratio * 40);
      score += pts;
      reasons.push(`Title match (${matchedRoleWords.join(", ")})`);
    } else {
      const descMatched = roleWords.filter((w) => combined.includes(w));
      if (descMatched.length > 0) {
        score += Math.round((descMatched.length / roleWords.length) * 18);
      }
    }
  }

  // 2. Keywords matching (up to 45 pts)
  const keywords = tokenize(profile.keywords);
  if (keywords.length > 0) {
    const matchedKeywords: string[] = [];
    let kwScore = 0;
    for (const kw of keywords) {
      if (titleLower.includes(kw)) {
        kwScore += 15;
        matchedKeywords.push(kw);
      } else if (tagsLower.some((t) => t.includes(kw))) {
        kwScore += 12;
        matchedKeywords.push(kw);
      } else if (descLower.includes(kw)) {
        kwScore += 9;
        matchedKeywords.push(kw);
      }
    }
    const capped = Math.min(45, kwScore);
    if (capped > 0) {
      score += capped;
      reasons.push(`Skills: ${matchedKeywords.slice(0, 5).join(", ")}`);
    }
  } else {
    score += 20;
  }

  // 3. Location / Work Mode matching (up to 15 pts)
  const desiredLocations = tokenize(profile.locations);
  const workMode = profile.workMode || (profile.remoteOnly ? "remote" : "any");

  if (workMode === "remote" || profile.remoteOnly) {
    if (
      job.remote ||
      locationLower.includes("remote") ||
      locationLower.includes("worldwide") ||
      locationLower.includes("anywhere")
    ) {
      score += 15;
      reasons.push("Remote compatible");
    } else if (desiredLocations.some((loc) => locationLower.includes(loc))) {
      score += 10;
      reasons.push(`Location: ${job.location}`);
    }
  } else if (workMode === "hybrid" && locationLower.includes("hybrid")) {
    score += 15;
    reasons.push("Hybrid match");
  } else if (desiredLocations.length === 0) {
    score += 10;
  } else {
    const locMatch = desiredLocations.find(
      (loc) =>
        locationLower.includes(loc) ||
        (loc === "remote" && job.remote) ||
        locationLower.includes("worldwide")
    );
    if (locMatch) {
      score += 15;
      reasons.push(`Location: ${locMatch}`);
    }
  }

  // 4. Experience level & employment type alignment (small bonus/penalty)
  const empType = profile.employmentType || "full_time";
  if (empType === "contract" && /contract|freelance|consultant/i.test(combined)) {
    score += 5;
    reasons.push("Contract friendly");
  } else if (empType === "internship" && /intern|internship/i.test(titleLower)) {
    score += 10;
    reasons.push("Internship match");
  }

  const expLevel = profile.experienceLevel || "any";
  if (expLevel === "senior" && /\b(senior|sr\.?|staff|lead|principal)\b/i.test(titleLower)) {
    score += 5;
    reasons.push("Senior level match");
  } else if (expLevel === "entry" && /\b(junior|jr\.?|entry|associate|new grad)\b/i.test(titleLower)) {
    score += 5;
    reasons.push("Entry level match");
  }

  // Small bonus if exclude word appears only in description (not title) -> slight penalty
  for (const ex of excludes) {
    if (!titleLower.includes(ex) && descLower.includes(ex)) {
      score = Math.max(0, score - 10);
    }
  }

  return {
    score: Math.min(100, Math.max(0, score)),
    reasons,
    excluded: false,
  };
}

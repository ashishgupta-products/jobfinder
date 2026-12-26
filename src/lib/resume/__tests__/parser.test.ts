import { describe, expect, it } from "vitest";
import { parseResumeText } from "../parser";

describe("parseResumeText", () => {
  it("extracts name, role, skills, experience, LinkedIn, GitHub, and summary from resume text", () => {
    const sample = `
Ashish Gupta
ashish@example.com | +91 98765 43210
https://linkedin.com/in/ashishgupta | https://github.com/ashishgupta

Summary
Full Stack Engineer with 4 years of experience building scalable SaaS products using TypeScript, React, Next.js, Node.js, PostgreSQL, and Docker.

Experience
2022 - 2026 Senior Software Engineer at Acme Cloud
Built microservices on AWS and FastAPI.
`;

    const parsed = parseResumeText(sample);
    expect(parsed.name).toBe("Ashish Gupta");
    expect(parsed.email).toBe("ashish@example.com");
    expect(parsed.phone).toBe("+919876543210");
    expect(parsed.linkedinUrl).toBe("https://linkedin.com/in/ashishgupta");
    expect(parsed.portfolioUrl).toBe("https://github.com/ashishgupta");
    expect(parsed.desiredRole).toBe("Full Stack Engineer");
    expect(parsed.yearsExperience).toBe("2-4");
    expect(parsed.skills).toContain("TypeScript");
    expect(parsed.skills).toContain("React");
    expect(parsed.skills).toContain("Next.js");
    expect(parsed.resumeSummary).toContain("scalable SaaS products");
  });
});

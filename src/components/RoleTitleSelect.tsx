"use client";

import { useState } from "react";

export const ROLE_GROUPS: Array<{ label: string; roles: string[] }> = [
  {
    label: "Internships",
    roles: [
      "Software Engineer Intern",
      "Full Stack Developer Intern",
      "Frontend Developer Intern",
      "Backend Developer Intern",
      "AI / Machine Learning Intern",
      "Data Science Intern",
      "Data Analyst Intern",
      "DevOps / Cloud Intern",
      "Mobile App Developer Intern",
      "QA / Testing Intern",
      "Cybersecurity Intern",
      "Product Management Intern",
      "UI/UX Design Intern",
      "Digital Marketing Intern",
      "Business Development Intern",
      "Finance / Operations Intern",
    ],
  },
  {
    label: "Engineering & AI",
    roles: [
      "Full Stack Engineer",
      "Frontend Engineer",
      "Backend Engineer",
      "Software Engineer",
      "Founding Engineer",
      "AI / ML Engineer",
      "Prompt / LLM Engineer",
      "MLOps Engineer",
      "Data Engineer",
      "Data Scientist",
      "Data Analyst",
      "DevOps / SRE Engineer",
      "Cloud Architect",
      "Mobile Engineer",
      "QA / Automation Engineer",
      "Cybersecurity Engineer",
      "Blockchain / Web3 Engineer",
      "Embedded Systems Engineer",
      "Game Developer",
      "Engineering Manager",
    ],
  },
  {
    label: "Product, Design & Growth",
    roles: [
      "Product Manager",
      "Technical Product Manager",
      "Project Manager / Scrum Master",
      "Business Analyst",
      "Product Designer",
      "UI/UX Designer",
      "Technical Writer",
      "Developer Advocate (DevRel)",
      "Growth Marketer",
      "Digital Marketing Manager",
      "Social Media / Content Manager",
      "Business Development / Sales",
      "Account Executive",
      "Solutions Engineer",
      "HR / Talent Acquisition Specialist",
      "Operations / Chief of Staff",
    ],
  },
];

export const ROLE_TITLE_OPTIONS = ROLE_GROUPS.flatMap((g) => g.roles);

const CUSTOM_VALUE = "__custom__";

export function RoleTitleSelect({
  value,
  onChange,
  required = true,
}: {
  value: string;
  onChange: (newValue: string) => void;
  required?: boolean;
}) {
  const isKnown = ROLE_TITLE_OPTIONS.includes(value);
  const [forceCustom, setForceCustom] = useState(false);

  const showCustomInput = forceCustom || (value !== "" && !isKnown);
  const selectValue = showCustomInput ? CUSTOM_VALUE : isKnown ? value : "";

  return (
    <div className="space-y-2">
      <select
        required={required && !showCustomInput}
        value={selectValue}
        onChange={(e) => {
          const v = e.target.value;
          if (v === CUSTOM_VALUE) {
            setForceCustom(true);
            if (isKnown) onChange("");
          } else {
            setForceCustom(false);
            onChange(v);
          }
        }}
        className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#141413] focus:outline-none"
      >
        <option value="" disabled>
          Select desired job role...
        </option>
        {ROLE_GROUPS.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.roles.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </optgroup>
        ))}
        <option value={CUSTOM_VALUE}>Custom / Other role...</option>
      </select>

      {showCustomInput && (
        <input
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Type your custom role title..."
          className="w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#141413] focus:outline-none"
        />
      )}
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import { Check, FileText, Loader2, Upload } from "lucide-react";

export interface ParsedResumeData {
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
}

export function ResumeDropzone({
  onParsed,
}: {
  onParsed: (data: ParsedResumeData, fileName: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  async function processFile(file: File) {
    setParsing(true);
    setStatus(null);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/resume/parse", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        fileName?: string;
        parsed?: ParsedResumeData;
        error?: string;
      };

      if (!res.ok || !data.parsed) {
        setStatus({ ok: false, text: data.error || "Could not parse resume." });
        return;
      }

      onParsed(data.parsed, data.fileName || file.name);
      setStatus({
        ok: true,
        text: `Imported "${file.name}" — profile, skills, links, and role fields populated.`,
      });
    } catch {
      setStatus({ ok: false, text: "Network error while reading resume." });
    } finally {
      setParsing(false);
    }
  }

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) processFile(file);
        }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-xl border border-dashed p-5 transition ${
          dragging
            ? "border-[#141413] bg-[#f3f2ec]"
            : "border-[#c9c6bc] bg-[#faf9f5] hover:border-[#141413] hover:bg-[#f3f2ec]"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.txt,.md"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) processFile(file);
          }}
        />

        {parsing ? (
          <div className="flex items-center justify-center gap-2.5 py-2 text-xs font-medium text-[#141413]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Reading resume and extracting fields...
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e5e3dc] bg-white text-[#141413]">
                <Upload className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-[#141413]">
                  Drop resume file or click to upload
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[#5c5b55]">
                  <FileText className="h-3 w-3" />
                  PDF, DOCX, TXT, or MD · Auto-fills your details below
                </div>
              </div>
            </div>
            <span className="rounded-lg border border-[#d6d3c9] bg-white px-3 py-1.5 text-xs font-semibold text-[#141413]">
              Choose file
            </span>
          </div>
        )}
      </div>

      {status && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
            status.ok
              ? "border-[#b8ddd2] bg-[#ebf5f2] text-[#0f6e56]"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <Check className="h-3.5 w-3.5 shrink-0" />
          {status.text}
        </div>
      )}
    </div>
  );
}

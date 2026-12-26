import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { extractResumeTextFromFile, parseResumeText } from "@/lib/resume/parser";

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "Please upload a resume file." }, { status: 400 });
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Resume file is too large (max 5 MB)." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const rawText = await extractResumeTextFromFile(file.name, buffer);

    if (!rawText || rawText.length < 20) {
      return NextResponse.json(
        {
          error:
            "Could not extract readable text from this file. If it is a scanned image PDF, please upload a text-based PDF, DOCX, or TXT resume.",
        },
        { status: 400 }
      );
    }

    const parsed = parseResumeText(rawText);
    return NextResponse.json({ ok: true, fileName: file.name, parsed });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to parse resume." },
      { status: 400 }
    );
  }
}

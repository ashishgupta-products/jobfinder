import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ArrowUpRight, Check, Mail, MessageSquare, Terminal } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen bg-[#faf9f5] text-[#141413]">
      {/* Top Bar */}
      <header className="border-b border-[#e5e3dc] bg-[#faf9f5]/90 backdrop-blur sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#141413] text-xs font-bold text-[#faf9f5] font-mono">
              JF
            </span>
            <span className="text-sm font-bold tracking-tight">JobFinder</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-1.5 text-sm font-medium text-[#5c5b55] hover:text-[#141413] transition"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-[#141413] px-4 py-1.5 text-sm font-semibold text-[#faf9f5] hover:bg-[#2a2a28] transition"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6">
        {/* Asymmetric Hero */}
        <section className="grid gap-12 py-16 lg:grid-cols-12 lg:items-center lg:py-24">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-md border border-[#e5e3dc] bg-white px-2.5 py-1 text-xs font-medium text-[#5c5b55]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0f6e56]" />
              Built for direct outreach, not blind applications
            </div>

            <h1 className="text-4xl font-extrabold tracking-[-0.03em] text-[#141413] sm:text-5xl leading-[1.08]">
              Skip the job portal queue. Reach the hiring team directly.
            </h1>

            <p className="text-base text-[#5c5b55] leading-relaxed max-w-xl">
              Drop your resume once. JobFinder monitors LinkedIn, Internshala, Naukri, Wellfound,
              YC/HN threads, and company career boards—extracts founder emails and WhatsApp numbers,
              syncs to Google Sheets, and writes ready-to-send Gmail drafts.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-[#141413] px-5 py-2.5 text-sm font-semibold text-[#faf9f5] hover:bg-[#2a2a28] transition"
              >
                Create free account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-[#d6d3c9] bg-white px-5 py-2.5 text-sm font-semibold text-[#141413] hover:bg-[#f3f2ec] transition"
              >
                Open workspace
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-[#5c5b55]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#0f6e56]" />
                No paid API keys required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#0f6e56]" />
                Pushes directly to Gmail Drafts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[#0f6e56]" />
                Free WhatsApp &amp; Sheets sync
              </span>
            </div>
          </div>

          {/* Live Workspace Preview Mockup */}
          <div className="lg:col-span-6">
            <div className="rounded-xl border border-[#e5e3dc] bg-white shadow-[0_12px_40px_-15px_rgba(20,20,19,0.08)] overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#e5e3dc] bg-[#f7f6f2] px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#d6d3c9]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#d6d3c9]" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#d6d3c9]" />
                </div>
                <span className="font-mono text-[11px] text-[#8a8880]">
                  findings / full-stack-intern
                </span>
              </div>

              <div className="divide-y divide-[#efede7]">
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#141413]">
                        Founding Product Engineer
                      </div>
                      <div className="mt-0.5 text-xs text-[#5c5b55]">
                        Supabase · Remote · Ashby ATS
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#0f6e56] bg-[#ebf5f2] px-2 py-0.5 rounded">
                      92% match
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded border border-[#e5e3dc] bg-[#faf9f5] px-2 py-0.5 font-medium">
                      Kris Woods (Hiring Lead) <ArrowUpRight className="h-3 w-3 text-[#8a8880]" />
                    </span>
                    <span className="inline-flex items-center gap-1 rounded border border-[#e5e3dc] bg-white px-2 py-0.5 font-mono text-[11px]">
                      <Mail className="h-3 w-3 text-[#0f6e56]" />
                      kris@supabase.com
                    </span>
                  </div>
                </div>

                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#141413]">
                        Product Management Intern
                      </div>
                      <div className="mt-0.5 text-xs text-[#5c5b55]">
                        Miko Robotics · Mumbai / Hybrid · LinkedIn
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#0f6e56] bg-[#ebf5f2] px-2 py-0.5 rounded">
                      86% match
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded border border-[#e5e3dc] bg-[#faf9f5] px-2 py-0.5 font-medium">
                      Sneh Vaswani (Co-Founder &amp; CEO)
                    </span>
                    <span className="inline-flex items-center gap-1 rounded border border-[#e5e3dc] bg-white px-2 py-0.5 font-mono text-[11px]">
                      <MessageSquare className="h-3 w-3 text-[#0f6e56]" />
                      +91 98••• ••210
                    </span>
                  </div>
                </div>

                <div className="bg-[#faf9f5] p-4">
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#8a8880] mb-1.5">
                    <span>PREPARED DRAFT · READY TO REVIEW</span>
                    <span className="text-[#0f6e56]">Saved to Gmail Drafts</span>
                  </div>
                  <div className="text-xs font-semibold text-[#141413]">
                    Subject: Founding Product Engineer at Supabase — Ashish Gupta
                  </div>
                  <p className="mt-1 text-xs text-[#5c5b55] line-clamp-2 leading-relaxed">
                    Hi Kris, I came across the Founding Product Engineer opening at Supabase and
                    wanted to reach out directly...
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Clean Numbered Workflow Strip */}
        <section className="border-t border-[#e5e3dc] py-16">
          <div className="grid gap-10 md:grid-cols-3">
            <div>
              <div className="font-mono text-xs font-semibold text-[#8a8880]">01 / INTAKE</div>
              <h2 className="mt-2 text-base font-bold text-[#141413]">
                Drop your resume once
              </h2>
              <p className="mt-1.5 text-sm text-[#5c5b55] leading-relaxed">
                PDF or DOCX parsing fills your skills, experience, links, and desired roles. Pick
                internships or full-time roles across LinkedIn, Internshala, Naukri, Wellfound, and
                ATS boards.
              </p>
            </div>

            <div>
              <div className="font-mono text-xs font-semibold text-[#8a8880]">02 / ENRICHMENT</div>
              <h2 className="mt-2 text-base font-bold text-[#141413]">
                Resolve companies &amp; contacts
              </h2>
              <p className="mt-1.5 text-sm text-[#5c5b55] leading-relaxed">
                Crawls job descriptions, company about/contact pages, structured JSON-LD, and web
                search to uncover founder names, direct emails (MX-checked), LinkedIn links, and
                WhatsApp numbers.
              </p>
            </div>

            <div>
              <div className="font-mono text-xs font-semibold text-[#8a8880]">03 / OUTREACH</div>
              <h2 className="mt-2 text-base font-bold text-[#141413]">
                Review drafts &amp; send anywhere
              </h2>
              <p className="mt-1.5 text-sm text-[#5c5b55] leading-relaxed">
                Every match gets a personalized email draft—open in Gmail in one click, append to
                your Gmail Drafts folder via IMAP, sync rows to Google Sheets, or message on
                WhatsApp.
              </p>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-[#e5e3dc] py-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#8a8880]">
          <div className="flex items-center gap-2">
            <Terminal className="h-3.5 w-3.5" />
            <span>JobFinder · Multi-tenant job discovery &amp; outreach workspace</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/login" className="hover:text-[#141413]">
              Sign in
            </Link>
            <Link href="/register" className="hover:text-[#141413]">
              Create account
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}

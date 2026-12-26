"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [headline, setHeadline] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const err = new URLSearchParams(window.location.search).get("error");
    if (err) setError(err);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, headline, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Registration failed");
        setLoading(false);
        return;
      }
      router.push("/dashboard/onboarding");
      router.refresh();
    } catch {
      setError("Network error while creating account.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf9f5] px-4 py-10">
      <div className="w-full max-w-sm rounded-xl border border-[#e5e3dc] bg-white p-7 shadow-xs">
        <Link href="/" className="mb-6 inline-flex items-center gap-2 text-[#141413]">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#141413] text-xs font-bold text-[#faf9f5] font-mono">
            JF
          </span>
          <span className="text-sm font-bold tracking-tight">JobFinder</span>
        </Link>

        <h1 className="text-xl font-bold tracking-tight text-[#141413]">Create account</h1>
        <p className="mt-1 text-xs text-[#5c5b55]">
          You&apos;ll drop your resume and set job preferences next.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="mt-5">
          <GoogleSignInButton label="Sign up with Google" />
        </div>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#e5e3dc]" />
          <span className="font-mono text-[10px] uppercase text-[#8a8880]">or email</span>
          <div className="h-px flex-1 bg-[#e5e3dc]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#141413]">Full name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ashish Gupta"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141413] placeholder-[#8a8880] focus:border-[#141413] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141413] placeholder-[#8a8880] focus:border-[#141413] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">
              Current role or focus
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Full-Stack Engineer / Product Intern"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141413] placeholder-[#8a8880] focus:border-[#141413] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#141413]">
              Password (6+ characters)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full rounded-lg border border-[#d6d3c9] bg-white px-3 py-2 text-sm text-[#141413] placeholder-[#8a8880] focus:border-[#141413] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#141413] py-2.5 text-sm font-semibold text-[#faf9f5] hover:bg-[#2a2a28] disabled:opacity-60 transition"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Continue
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#5c5b55]">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[#141413] underline underline-offset-2">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

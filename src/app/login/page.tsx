"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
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
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as {
        error?: string;
        user?: { onboardingCompleted?: boolean };
      };
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        setLoading(false);
        return;
      }
      router.push(data.user?.onboardingCompleted ? "/dashboard" : "/dashboard/onboarding");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#faf9f5] px-4">
      <div className="w-full max-w-sm rounded-xl border border-[#e5e3dc] bg-white p-7 shadow-xs">
        <Link href="/" className="mb-6 inline-flex items-center gap-2 text-[#141413]">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#141413] text-xs font-bold text-[#faf9f5] font-mono">
            JF
          </span>
          <span className="text-sm font-bold tracking-tight">JobFinder</span>
        </Link>

        <h1 className="text-xl font-bold tracking-tight text-[#141413]">Sign in</h1>
        <p className="mt-1 text-xs text-[#5c5b55]">
          Access your saved role agents, contacts, and prepared drafts.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {error}
          </div>
        )}

        <div className="mt-5">
          <GoogleSignInButton label="Continue with Google" />
        </div>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#e5e3dc]" />
          <span className="font-mono text-[10px] uppercase text-[#8a8880]">or email</span>
          <div className="h-px flex-1 bg-[#e5e3dc]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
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
            <label className="block text-xs font-semibold text-[#141413]">Password</label>
            <input
              type="password"
              required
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
            Sign in
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[#5c5b55]">
          New here?{" "}
          <Link href="/register" className="font-semibold text-[#141413] underline underline-offset-2">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}

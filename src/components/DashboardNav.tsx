"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Briefcase,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Mail,
  Settings,
  ShieldCheck,
  Target,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/onboarding", label: "Profile & Intake", icon: ClipboardList },
  { href: "/dashboard/roles", label: "Role Agents", icon: Target },
  { href: "/dashboard/jobs", label: "Findings", icon: Briefcase },
  { href: "/dashboard/drafts", label: "Email Drafts", icon: Mail },
  { href: "/dashboard/settings", label: "Channels", icon: Settings },
];

export function DashboardNav({
  userName,
  userEmail,
  userRole = "user",
}: {
  userName: string;
  userEmail: string;
  userRole?: string;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const items =
    userRole === "admin"
      ? [...NAV_ITEMS, { href: "/dashboard/admin", label: "Admin", icon: ShieldCheck }]
      : NAV_ITEMS;

  return (
    <aside className="flex w-full flex-col border-b border-[#e5e3dc] bg-[#f3f2ec] lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r lg:min-h-screen">
      <div className="flex items-center justify-between px-4 py-4 border-b border-[#e5e3dc]">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#141413] text-xs font-bold text-[#faf9f5] font-mono">
            JF
          </span>
          <span className="text-sm font-bold tracking-tight text-[#141413]">JobFinder</span>
        </Link>
      </div>

      <nav className="flex flex-row gap-1 overflow-x-auto px-2.5 py-3 lg:flex-col lg:flex-1">
        {items.map((item) => {
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-[13px] font-medium transition ${
                active
                  ? "bg-white text-[#141413] border border-[#e5e3dc] shadow-2xs font-semibold"
                  : "text-[#5c5b55] border border-transparent hover:bg-[#eae8e0] hover:text-[#141413]"
              }`}
            >
              <item.icon className={`h-4 w-4 ${active ? "text-[#141413]" : "text-[#8a8880]"}`} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="hidden lg:flex items-center justify-between gap-2 border-t border-[#e5e3dc] px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-xs font-semibold text-[#141413]">{userName}</span>
            {userRole === "admin" && (
              <span className="rounded border border-[#d6d3c9] bg-white px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-[#5c5b55]">
                Admin
              </span>
            )}
          </div>
          <div className="truncate font-mono text-[11px] text-[#8a8880]">{userEmail}</div>
        </div>
        <button
          onClick={handleLogout}
          title="Sign out"
          className="rounded-md p-1.5 text-[#8a8880] hover:bg-[#eae8e0] hover:text-[#141413] transition"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </aside>
  );
}

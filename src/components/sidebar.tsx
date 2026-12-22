"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

const NAV = [
  { href: "/", label: "Overview", icon: "M3 13h4v8H3zm7-6h4v14h-4zm7 3h4v11h-4z" },
  { href: "/sessions", label: "Sessions", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/checkouts", label: "Checkouts", icon: "M6 6h15l-1.5 9h-12zM6 6 5 3H2m6 18a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm9 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2z" },
  { href: "/details", label: "Details", icon: "M4 4h16v16H4zM4 10h16M10 10v10" },
  { href: "/guide", label: "How to read", icon: "M12 17v-1m0-3a2 2 0 1 0-2-2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" },
];

function Links() {
  const path = usePathname();
  const sp = useSearchParams();
  // keep the date range when switching pages
  const keep = new URLSearchParams();
  for (const k of ["range", "from", "to"]) {
    const v = sp.get(k);
    if (v) keep.set(k, v);
  }
  const qs = keep.toString();
  return (
    <nav className="flex gap-1 md:flex-col">
      {NAV.map((n) => {
        const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href === "/guide" || !qs ? n.href : `${n.href}?${qs}`}
            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
              active ? "bg-ink text-bg" : "text-muted hover:bg-line/60 hover:text-ink"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <path d={n.icon} />
            </svg>
            <span className="hidden sm:inline">{n.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function ThemeToggle() {
  return (
    <button
      type="button"
      onClick={() => {
        const el = document.documentElement;
        const next = el.dataset.theme === "dark" ? "light" : "dark";
        el.dataset.theme = next;
        try { localStorage.setItem("wj-theme", next); } catch {}
      }}
      className="rounded-lg px-3 py-2 text-left text-[12px] text-muted hover:bg-line/60 hover:text-ink"
      aria-label="Switch light / dark"
    >
      ◐ <span className="hidden sm:inline">Light / dark</span>
    </button>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 z-20 flex h-auto shrink-0 flex-col gap-4 border-line bg-card px-3 py-4 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:top-auto max-md:flex-row max-md:items-center max-md:justify-between max-md:border-t md:h-screen md:w-52 md:border-r">
      <div className="hidden px-3 md:block">
        <div className="text-[15px] font-semibold tracking-tight">Journey tracker</div>
        <div className="text-[11px] text-faint">Wonderchef · read-only</div>
      </div>
      <Suspense fallback={<div className="h-40" />}>
        <Links />
      </Suspense>
      <div className="md:mt-auto">
        <ThemeToggle />
      </div>
    </aside>
  );
}

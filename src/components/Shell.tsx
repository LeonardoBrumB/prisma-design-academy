import Link from "next/link";
import ThemeToggle from "./ThemeToggle";
import { getUser, homeFor, type User } from "@/lib/auth";
import { logoutAction } from "@/lib/actions";

export function Logo({ size = 36 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
        <path d="M20 3 L37 35 H3 Z" fill="var(--blue)" />
        <path d="M20 3 L37 35 H20 Z" fill="var(--pink)" />
        <path d="M3 35 L20 20 L37 35 Z" fill="var(--sand)" opacity=".95" />
      </svg>
      <span className="font-display text-2xl font-extrabold tracking-tight">Prisma</span>
    </span>
  );
}

const nav = [["/#courses", "Courses"], ["/#how-it-works", "How it works"], ["/#portal", "Portal"], ["/enroll", "Enroll"]];

export async function SiteHeader() {
  const u = await getUser();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 md:px-8">
        <Link href="/" aria-label="Prisma, home page" className="flex min-h-11 items-center"><Logo /></Link>
        <nav aria-label="Main" className="hidden items-center gap-8 text-base font-semibold lg:flex">
          {nav.map(([h, t]) => <a key={h} href={h} className="py-3 hover:underline decoration-2 underline-offset-8 decoration-pink">{t}</a>)}
        </nav>
        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          <Link href={u ? homeFor(u.role) : "/login"} className="btn btn-blue btn-pop !px-5">{u ? "My portal" : "Sign in"}</Link>
          <details className="relative lg:hidden">
            <summary aria-label="Open menu" className="grid h-12 w-12 cursor-pointer list-none place-items-center rounded-full border-2 border-ink/80 text-xl">☰</summary>
            <div className="absolute right-0 top-14 w-56 rounded-2xl border-2 border-ink bg-surface p-2 shadow-xl">
              {nav.map(([h, t]) => <a key={h} href={h} className="block rounded-xl px-4 py-3 font-semibold hover:bg-sand">{t}</a>)}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-line px-5 py-12 md:px-8">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 md:flex-row md:items-end">
        <div><Logo /><p className="mt-3 max-w-sm text-soft">100% online design academy. Demo site: brand, courses, teachers and data are fictional.</p></div>
        <div className="flex gap-6 font-semibold"><Link href="/enroll">Enroll</Link><Link href="/login">Portal</Link></div>
      </div>
    </footer>
  );
}

const roleLabel = { student: "Student", teacher: "Teacher", admin: "Admin" } as const;

export function PortalHeader({ user, links }: { user: User; links?: [string, string][] }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-3 px-5 md:px-8">
        <div className="flex items-center gap-4">
          <Link href="/" aria-label="Prisma, website" className="flex min-h-11 items-center"><Logo size={32} /></Link>
          <span className="hidden rounded-full bg-pink px-3 py-1 text-sm font-bold text-[var(--on-pink)] sm:inline">{roleLabel[user.role]}</span>
        </div>
        <nav aria-label="Portal" className="hidden items-center gap-6 font-semibold md:flex">
          {links?.map(([h, t]) => <Link key={h} href={h} className="py-3 hover:underline decoration-2 underline-offset-8 decoration-pink">{t}</Link>)}
        </nav>
        <div className="flex items-center gap-2.5">
          <Link href="/account" className="flex min-h-11 max-w-40 items-center truncate px-2 text-sm font-semibold underline decoration-pink decoration-2 underline-offset-4">My account</Link>
          <ThemeToggle />
          <form action={logoutAction}><button className="btn btn-ghost !px-5">Sign out</button></form>
        </div>
      </div>
    </header>
  );
}

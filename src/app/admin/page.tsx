import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { PortalHeader } from "@/components/Shell";
import { UserForm, CourseForm } from "@/components/Forms";
import { deleteUser, deleteCourse, deleteLesson, setPublished, deleteComment } from "@/lib/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin | Prisma" };

const tabs = [["overview", "Overview"], ["users", "Users"], ["courses", "Courses"], ["lessons", "Lessons"], ["comments", "Comments"], ["enrollments", "Enrollments"], ["security", "Security"]] as const;
const roleName = { student: "Student", teacher: "Teacher", admin: "Admin" } as const;
const date = (s: string) => new Date(s.replace(" ", "T") + "Z").toLocaleDateString("en-US");
const ALERT_KINDS = "'login_failed','access_denied','text_blocked','reset_failed','password_change_failed'";
const OVERVIEW = [["Students", "SELECT COUNT(*) c FROM users WHERE role='student'", "bg-pink text-[var(--on-pink)]"], ["Teachers", "SELECT COUNT(*) c FROM users WHERE role='teacher'", "bg-blue text-[var(--on-blue)]"], ["Published lessons", "SELECT COUNT(*) c FROM lessons WHERE published=1", "bg-sand text-ink"], ["Courses", "SELECT COUNT(*) c FROM courses", "bg-surface text-ink"], ["Comments", "SELECT COUNT(*) c FROM comments", "bg-surface text-ink"], ["Enrollment requests", "SELECT COUNT(*) c FROM enrollments", "bg-pink text-[var(--on-pink)]"], ["Security alerts (24 h)", `SELECT COUNT(*) c FROM security_log WHERE kind IN (${ALERT_KINDS}) AND at > strftime('%s','now') - 86400`, "bg-blue text-[var(--on-blue)]"]];
const SQL_LOG = "SELECT at,kind,detail,ip FROM security_log ORDER BY id DESC LIMIT 100";
const KIND: Record<string, string> = { login_failed: "Login failed", access_denied: "Access denied", text_blocked: "Text blocked", admin_login: "Admin login", reset_requested: "Code requested", reset_failed: "Wrong code", password_reset: "Password reset", password_changed: "Password changed", password_change_failed: "Password change failed" };
const ALERT = new Set(["login_failed", "access_denied", "text_blocked", "reset_failed", "password_change_failed"]);
const SQL_USERS = "SELECT id,name,email,role,created FROM users ORDER BY role,name";
const SQL_COURSES = "SELECT id,title,summary,hours FROM courses ORDER BY id";
const SQL_LESSONS = "SELECT l.id,l.title,l.published,c.title course,u.name teacher FROM lessons l JOIN courses c ON c.id=l.course_id JOIN users u ON u.id=l.teacher_id ORDER BY l.id DESC";
const SQL_COMMENTS = "SELECT c.id,c.body,u.name,l.title lesson FROM comments c JOIN users u ON u.id=c.user_id JOIN lessons l ON l.id=c.lesson_id ORDER BY c.id DESC";
const SQL_ENROLL = "SELECT e.id,e.name,e.email,e.phone,e.created,c.title course FROM enrollments e JOIN courses c ON c.id=e.course_id ORDER BY e.id DESC";
const BY_TAB: Record<string, string[]> = { overview: OVERVIEW.map((o) => o[1]), users: [SQL_USERS], courses: [SQL_COURSES], lessons: [SQL_LESSONS], comments: [SQL_COMMENTS], enrollments: [SQL_ENROLL], security: [SQL_LOG] };
const del = "btn !min-h-11 !px-3 text-sm underline decoration-pink decoration-2 underline-offset-4";

export default async function Admin({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await requireRole("admin");
  const sp = await searchParams;
  const tab = tabs.find((t) => t[0] === sp.tab)?.[0] ?? "overview";
  const R = new Map<string, unknown[]>(await Promise.all(BY_TAB[tab].map(async (sql) => [sql, await db().prepare(sql).all()] as [string, unknown[]])));
  const q = <T,>(sql: string) => (R.get(sql) ?? []) as T[];

  return (
    <>
      <PortalHeader user={user} links={[["/admin", "Dashboard"]]} />
      <main className="mx-auto max-w-7xl px-5 py-12 md:px-8 md:py-16">
        <h1 className="font-display text-4xl font-extrabold leading-none tracking-tight md:text-6xl">Admin dashboard</h1>
        <nav aria-label="Dashboard sections" className="mt-8 flex gap-2 overflow-x-auto pb-2">
          {tabs.map(([k, t]) => (
            <Link key={k} href={`/admin?tab=${k}`} aria-current={tab === k ? "page" : undefined} className={`shrink-0 rounded-full border-2 border-ink px-5 py-2.5 font-bold ${tab === k ? "bg-ink text-bg" : "hover:bg-sand"}`}>{t}</Link>
          ))}
        </nav>

        <div className="mt-8">
          {tab === "overview" && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {OVERVIEW.map(([t, sql, cls]) => (
                <li key={t} className={`rounded-3xl border-2 border-ink p-6 ${cls}`}>
                  <p className="font-bold">{t}</p>
                  <p className="font-display text-6xl font-extrabold">{String(q<{ c: number }>(sql)[0]?.c ?? 0)}</p>
                </li>
              ))}
            </ul>
          )}

          {tab === "users" && (
            <div className="space-y-8">
              <section className="rounded-3xl border-2 border-ink bg-surface p-6"><h2 className="font-display mb-4 text-2xl font-bold">New user</h2><UserForm /></section>
              <ul className="space-y-3">
                {q<{ id: number; name: string; email: string; role: keyof typeof roleName; created: string }>(SQL_USERS).map((u) => (
                  <li key={u.id} className="flex flex-wrap items-center gap-4 rounded-2xl border-2 border-line bg-surface p-4">
                    <div className="min-w-0 flex-1 basis-56"><p className="font-bold">{u.name}</p><p className="truncate text-soft">{u.email}</p></div>
                    <span className="rounded-full border-2 border-ink px-3 py-1 text-sm font-bold">{roleName[u.role]}</span>
                    {u.id !== user.id ? <form action={deleteUser.bind(null, u.id)}><button className={del}>Remove</button></form> : <span className="text-sm text-soft">you</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === "courses" && (
            <div className="space-y-8">
              <section className="rounded-3xl border-2 border-ink bg-surface p-6"><h2 className="font-display mb-4 text-2xl font-bold">New course</h2><CourseForm /></section>
              <ul className="space-y-3">
                {q<{ id: number; title: string; summary: string; hours: number }>(SQL_COURSES).map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-4 rounded-2xl border-2 border-line bg-surface p-4">
                    <div className="min-w-0 flex-1 basis-64"><p className="font-bold">{c.title} · {c.hours} h</p><p className="text-soft">{c.summary}</p></div>
                    <form action={deleteCourse.bind(null, c.id)}><button className={del}>Remove</button></form>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-soft">Removing a course also removes its lessons.</p>
            </div>
          )}

          {tab === "lessons" && (
            <div className="space-y-4">
              <Link href="/admin/lesson/new" className="btn btn-pink">+ New lesson</Link>
              <ul className="space-y-3">
                {q<{ id: number; title: string; course: string; teacher: string; published: number }>(SQL_LESSONS).map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-4 rounded-2xl border-2 border-line bg-surface p-4">
                    <div className="min-w-0 flex-1 basis-64"><p className="font-bold">{l.title}</p><p className="text-soft">{l.course} · {l.teacher}</p></div>
                    <span className={`rounded-full px-3 py-1 text-sm font-bold ${l.published ? "bg-blue text-[var(--on-blue)]" : "border-2 border-dashed border-ink"}`}>{l.published ? "Published" : "Draft"}</span>
                    <div className="flex flex-wrap gap-2">
                      <form action={setPublished.bind(null, l.id, !l.published)}><button className="btn btn-ghost !min-h-11 !px-3 text-sm">{l.published ? "Unpublish" : "Publish"}</button></form>
                      <Link href={`/admin/lesson/${l.id}`} className="btn btn-ghost !min-h-11 !px-3 text-sm">Edit</Link>
                      <form action={deleteLesson.bind(null, l.id)}><button className={del}>Delete</button></form>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {tab === "comments" && (
            <ul className="space-y-3">
              {q<{ id: number; body: string; name: string; lesson: string }>(SQL_COMMENTS).map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-4 rounded-2xl border-2 border-line bg-surface p-4">
                  <div className="min-w-0 flex-1 basis-64"><p className="text-sm text-soft">{c.name} on “{c.lesson}”</p><p>{c.body}</p></div>
                  <form action={deleteComment.bind(null, c.id)}><button className={del}>Delete</button></form>
                </li>
              ))}
              {q(SQL_COMMENTS).length === 0 && <li className="text-soft">No comments.</li>}
            </ul>
          )}

          {tab === "enrollments" && (
            <ul className="space-y-3">
              {q<{ id: number; name: string; email: string; phone: string; course: string; created: string }>(SQL_ENROLL).map((e) => (
                <li key={e.id} className="rounded-2xl border-2 border-line bg-surface p-4">
                  <p className="font-bold">{e.name} <span className="font-normal text-soft">· {e.course}</span></p>
                  <p className="text-soft">{e.email}{e.phone ? ` · ${e.phone}` : ""} · {date(e.created)}</p>
                </li>
              ))}
              {q(SQL_ENROLL).length === 0 && <li className="text-soft">No enrollment requests yet.</li>}
            </ul>
          )}

          {tab === "security" && (
            <div className="space-y-4">
              <p className="text-soft">Last 100 events. Failed logins, denied access and blocked texts are highlighted. Times are in UTC.</p>
              <ul className="space-y-2">
                {q<{ at: number; kind: string; detail: string; ip: string }>(SQL_LOG).map((e, i) => (
                  <li key={i} className={`flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-2xl border-2 p-4 ${ALERT.has(e.kind) ? "border-pink bg-pink/15" : "border-line bg-surface"}`}>
                    <span className="font-bold">{KIND[e.kind] ?? e.kind}</span>
                    <span className="min-w-0 flex-1 basis-48 break-words text-soft">{e.detail}</span>
                    <span className="text-sm text-soft">{e.ip} · {new Date(e.at * 1000).toLocaleString("en-US", { timeZone: "UTC" })}</span>
                  </li>
                ))}
                {q(SQL_LOG).length === 0 && <li className="text-soft">No events recorded.</li>}
              </ul>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

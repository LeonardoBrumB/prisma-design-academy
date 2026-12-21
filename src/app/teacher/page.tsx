import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { PortalHeader } from "@/components/Shell";
import { Stars } from "@/components/Player";
import { setPublished, deleteLesson } from "@/lib/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Teacher portal | Prisma" };

type Row = { id: number; title: string; course_title: string; published: number; likes: number; avg: number | null; comments: number };

export default async function Teacher() {
  const user = await requireRole("teacher");
  const rows = await db().prepare(`
    SELECT l.id,l.title,l.published,c.title course_title,
      (SELECT COUNT(*) FROM likes WHERE lesson_id=l.id) likes,
      (SELECT AVG(stars) FROM ratings WHERE lesson_id=l.id) avg,
      (SELECT COUNT(*) FROM comments WHERE lesson_id=l.id) comments
    FROM lessons l JOIN courses c ON c.id=l.course_id WHERE l.teacher_id=? ORDER BY l.id DESC`).all(user.id) as Row[];
  return (
    <>
      <PortalHeader user={user} links={[["/teacher", "My lessons"]]} />
      <main className="mx-auto max-w-7xl px-5 py-12 md:px-8 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <h1 className="font-display text-4xl font-extrabold leading-none tracking-tight md:text-6xl">Your lessons</h1>
          <Link href="/teacher/lesson/new" className="btn btn-pink">+ New lesson</Link>
        </div>
        <ul className="mt-10 space-y-4">
          {rows.length === 0 && <li className="rounded-2xl border-2 border-ink p-6">You have not created any lessons yet.</li>}
          {rows.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-3xl border-2 border-ink bg-surface p-5 md:p-6">
              <div className="min-w-0 flex-1 basis-64">
                <p className="text-sm font-bold text-blue">{l.course_title}</p>
                <h2 className="font-display text-2xl font-bold leading-snug">{l.title}</h2>
                <p className="mt-1 flex flex-wrap gap-x-4 text-soft"><span>♥ {l.likes}</span><Stars value={l.avg} /><span>{l.comments} comments</span></p>
              </div>
              <span className={`rounded-full px-4 py-1.5 text-sm font-bold ${l.published ? "bg-blue text-[var(--on-blue)]" : "border-2 border-dashed border-ink"}`}>{l.published ? "Published" : "Draft"}</span>
              <div className="flex flex-wrap gap-2">
                <form action={setPublished.bind(null, l.id, !l.published)}><button className="btn btn-ghost !min-h-11 !px-4 text-sm">{l.published ? "Unpublish" : "Publish"}</button></form>
                <Link href={`/teacher/lesson/${l.id}`} className="btn btn-ghost !min-h-11 !px-4 text-sm">Edit</Link>
                <form action={deleteLesson.bind(null, l.id)}><button className="btn !min-h-11 !px-4 text-sm underline decoration-pink decoration-2 underline-offset-4">Delete</button></form>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}

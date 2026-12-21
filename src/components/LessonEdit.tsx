import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import type { User } from "@/lib/auth";
import { PortalHeader } from "./Shell";
import { LessonForm } from "./Forms";
import Player from "./Player";

export default async function LessonEdit({ user, id, back, links }: { user: User; id: number | null; back: string; links: [string, string][] }) {
  const courses = await db().prepare("SELECT id,title FROM courses ORDER BY id").all() as { id: number; title: string }[];
  let v;
  if (id) {
    v = await db().prepare("SELECT teacher_id,title,description,video_url,course_id,published FROM lessons WHERE id=?").get(id) as { teacher_id: number; title: string; description: string; video_url: string; course_id: number; published: number } | undefined;
    if (!v || (user.role !== "admin" && v.teacher_id !== user.id)) notFound();
  }
  const likes = id ? ((await db().prepare("SELECT COUNT(*) c FROM likes WHERE lesson_id=?").get(id)) as { c: number }).c : 0;
  const r = (id ? await db().prepare("SELECT AVG(stars) a, COUNT(*) n FROM ratings WHERE lesson_id=?").get(id) : { a: null, n: 0 }) as { a: number | null; n: number };
  const coms = (id ? await db().prepare("SELECT c.id,c.body,u.name FROM comments c JOIN users u ON u.id=c.user_id WHERE c.lesson_id=? ORDER BY c.id DESC").all(id) : []) as { id: number; body: string; name: string }[];
  return (
    <>
      <PortalHeader user={user} links={links} />
      <main className="mx-auto max-w-3xl px-5 py-10 md:px-8 md:py-14">
        <Link href={back} className="inline-flex min-h-11 items-center font-bold underline decoration-pink decoration-2 underline-offset-4">← Back</Link>
        <h1 className="font-display mt-4 text-4xl font-extrabold leading-none tracking-tight md:text-5xl">{id ? "Edit lesson" : "New lesson"}</h1>
        {id && v && (
            <section className="mt-8 rounded-3xl border-2 border-ink bg-surface p-6">
              <h2 className="font-display text-2xl font-bold">How students saw it</h2>
              <div className="mt-4"><Player url={v.video_url} title={v.title} /></div>
              <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 font-bold">
                <span>♥ {likes} {likes === 1 ? "like" : "likes"}</span>
                <span>★ {r.a ? r.a.toFixed(1) : "no ratings"}{r.n ? ` (${r.n})` : ""}</span>
                <span>{coms.length} {coms.length === 1 ? "comment" : "comments"}</span>
              </p>
              <ul className="mt-4 grid gap-3">
                {coms.map((c) => (
                  <li key={c.id} className="rounded-2xl border-2 border-[var(--line)] p-4"><b>{c.name}</b><p className="mt-1 text-soft">{c.body}</p></li>
                ))}
                {coms.length === 0 && <li className="text-soft">No comments on this lesson yet.</li>}
              </ul>
            </section>
        )}
        <div className="mt-8"><LessonForm id={id} courses={courses} v={v} /></div>
      </main>
    </>
  );
}

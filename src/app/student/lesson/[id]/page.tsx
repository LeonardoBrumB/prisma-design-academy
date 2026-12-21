import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { PortalHeader } from "@/components/Shell";
import Player, { Stars } from "@/components/Player";
import { CommentForm } from "@/components/Forms";
import { toggleLike, rateLesson, deleteComment } from "@/lib/actions";

export const dynamic = "force-dynamic";

type Lesson = { id: number; title: string; description: string; video_url: string; course_title: string; teacher: string };
type Comment = { id: number; body: string; created: string; user_id: number; name: string };

export default async function LessonPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("student");
  const id = Number((await params).id);
  const d = db();
  const l = await d.prepare(`SELECT l.id,l.title,l.description,l.video_url,c.title course_title,u.name teacher FROM lessons l JOIN courses c ON c.id=l.course_id JOIN users u ON u.id=l.teacher_id WHERE l.id=? AND l.published=1`).get(id) as Lesson | undefined;
  if (!l) notFound();
  const likes = ((await d.prepare("SELECT COUNT(*) c FROM likes WHERE lesson_id=?").get(id)) as { c: number }).c;
  const liked = !!(await d.prepare("SELECT 1 FROM likes WHERE user_id=? AND lesson_id=?").get(user.id, id));
  const avg = ((await d.prepare("SELECT AVG(stars) a FROM ratings WHERE lesson_id=?").get(id)) as { a: number | null }).a;
  const mine = ((await d.prepare("SELECT stars FROM ratings WHERE user_id=? AND lesson_id=?").get(user.id, id)) as { stars: number } | undefined)?.stars ?? 0;
  const comments = await d.prepare("SELECT c.id,c.body,c.created,c.user_id,u.name FROM comments c JOIN users u ON u.id=c.user_id WHERE c.lesson_id=? ORDER BY c.id DESC").all(id) as Comment[];

  return (
    <>
      <PortalHeader user={user} links={[["/student", "My lessons"]]} />
      <main className="mx-auto max-w-5xl px-5 py-10 md:px-8 md:py-14">
        <Link href="/student" className="inline-flex min-h-11 items-center font-bold underline decoration-pink decoration-2 underline-offset-4">← Back to lessons</Link>
        <p className="mt-6 font-bold text-blue">{l.course_title}</p>
        <h1 className="font-display mt-1 text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">{l.title}</h1>
        <p className="mt-2 text-soft">with {l.teacher}</p>
        <div className="mt-8"><Player url={l.video_url} title={l.title} /></div>

        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-4 rounded-3xl border-2 border-ink bg-surface p-5">
          <form action={toggleLike.bind(null, id)}>
            <button aria-pressed={liked} className={`btn ${liked ? "btn-pink" : "btn-ghost"}`}>{liked ? "♥ Liked" : "♡ Like"} · {likes}</button>
          </form>
          <div>
            <p className="text-sm font-bold">Your rating</p>
            <div className="flex" role="group" aria-label="Rate the lesson from 1 to 5 stars">
              {[1, 2, 3, 4, 5].map((n) => (
                <form key={n} action={rateLesson.bind(null, id, n)}>
                  <button aria-label={`${n} ${n === 1 ? "star" : "stars"}`} aria-pressed={mine === n} className={`grid h-11 w-11 place-items-center text-3xl transition-transform hover:scale-125 ${n <= mine ? "text-pink" : "text-ink/30"}`}>★</button>
                </form>
              ))}
            </div>
          </div>
          <div className="ml-auto text-right"><p className="text-sm text-soft">Class average</p><Stars value={avg} size="text-2xl" /></div>
        </div>

        {l.description && <p className="mt-8 max-w-3xl text-lg">{l.description}</p>}

        <section className="mt-14" aria-labelledby="coms">
          <h2 id="coms" className="font-display text-3xl font-bold">Comments ({comments.length})</h2>
          <div className="mt-5 max-w-2xl"><CommentForm lessonId={id} /></div>
          <ul className="mt-8 space-y-4">
            {comments.map((c) => (
              <li key={c.id} className="rounded-2xl border-2 border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-bold">{c.name}</p>
                  {c.user_id === user.id && <form action={deleteComment.bind(null, c.id)}><button className="min-h-11 px-2 text-sm font-bold underline decoration-pink decoration-2 underline-offset-4">Delete</button></form>}
                </div>
                <p className="mt-1">{c.body}</p>
              </li>
            ))}
            {comments.length === 0 && <li className="text-soft">Be the first to comment.</li>}
          </ul>
        </section>
      </main>
    </>
  );
}

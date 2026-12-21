import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { PortalHeader } from "@/components/Shell";
import { Stars } from "@/components/Player";

export const dynamic = "force-dynamic";
export const metadata = { title: "Student portal | Prisma" };

type Row = { id: number; title: string; description: string; course_title: string; tone: "pink" | "blue" | "sand"; teacher: string; likes: number; avg: number | null };
const tone = { pink: "bg-pink text-[var(--on-pink)]", blue: "bg-blue text-[var(--on-blue)]", sand: "bg-sand text-ink" } as const;

export default async function Student() {
  const user = await requireRole("student");
  const rows = await db().prepare(`
    SELECT l.id,l.title,l.description,c.title course_title,c.tone,u.name teacher,
      (SELECT COUNT(*) FROM likes WHERE lesson_id=l.id) likes,
      (SELECT AVG(stars) FROM ratings WHERE lesson_id=l.id) avg
    FROM lessons l JOIN courses c ON c.id=l.course_id JOIN users u ON u.id=l.teacher_id
    WHERE l.published=1 ORDER BY c.id, l.id`).all() as Row[];
  const groups = new Map<string, Row[]>();
  for (const r of rows) groups.set(r.course_title, [...(groups.get(r.course_title) ?? []), r]);
  const first = user.name.split(" ")[0];
  return (
    <>
      <PortalHeader user={user} links={[["/student", "My lessons"]]} />
      <main className="mx-auto max-w-7xl px-5 py-12 md:px-8 md:py-16">
        <h1 className="font-display text-4xl font-extrabold leading-none tracking-tight md:text-6xl">Hi, {first}. What shall we watch today?</h1>
        {rows.length === 0 && <p className="mt-10 rounded-2xl border-2 border-ink p-6">There are no published lessons yet.</p>}
        {[...groups].map(([course, lessons]) => (
          <section key={course} className="mt-14" aria-labelledby={`c-${lessons[0].id}`}>
            <h2 id={`c-${lessons[0].id}`} className="font-display text-3xl font-bold">{course}</h2>
            <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {lessons.map((l) => (
                <li key={l.id}>
                  <Link href={`/student/lesson/${l.id}`} className="group flex h-full flex-col overflow-hidden rounded-3xl border-2 border-ink bg-surface transition-transform duration-300 hover:-translate-y-1.5">
                    <div className={`relative grid aspect-video place-items-center ${tone[l.tone]}`}>
                      <span className="grid h-14 w-14 place-items-center rounded-full bg-ink text-bg transition-transform group-hover:scale-110" aria-hidden="true">▶</span>
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="font-display text-xl font-bold leading-snug">{l.title}</h3>
                      <p className="mt-1.5 line-clamp-2 text-soft">{l.description}</p>
                      <div className="mt-auto flex items-center justify-between pt-4 text-sm"><span className="text-soft">{l.teacher}</span><span className="flex gap-3 font-bold"><Stars value={l.avg} /><span>♥ {l.likes}</span></span></div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </>
  );
}

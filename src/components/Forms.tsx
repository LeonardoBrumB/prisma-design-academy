"use client";
import { useActionState } from "react";
import Link from "next/link";
import { enrollAction, loginAction, addComment, saveLesson, createUser, createCourse, type FormState } from "@/lib/actions";

export function Msg({ s }: { s: FormState }) {
  if (!s) return null;
  if (s.error) return <p role="alert" className="rounded-xl border-2 border-pink bg-pink/15 px-4 py-3 font-semibold">{s.error}</p>;
  if (s.ok) return <p role="status" className="rounded-xl border-2 border-blue bg-blue/10 px-4 py-3 font-semibold">{s.ok}</p>;
  return null;
}
const L = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block text-sm font-bold">{t}<div className="mt-1.5">{children}</div></label>;

export function EnrollForm({ courses, current }: { courses: { id: number; title: string; slug: string }[]; current?: string }) {
  const [s, act, pending] = useActionState(enrollAction, undefined);
  const sel = courses.find((c) => c.slug === current)?.id;
  return (
    <form action={act} className="space-y-4 rounded-3xl border-2 border-ink bg-surface p-6 md:p-8">
      <L t="Full name"><input name="name" autoComplete="name" required className="field" /></L>
      <L t="E-mail"><input name="email" type="email" autoComplete="email" required className="field" /></L>
      <L t="Phone (optional)"><input name="phone" type="tel" autoComplete="tel" className="field" /></L>
      <L t="Course you want">
        <select name="course" defaultValue={sel ?? ""} required className="field">
          <option value="" disabled>Choose a course</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </L>
      <Msg s={s} />
      <button disabled={pending} className="btn btn-pink w-full">{pending ? "Sending..." : "Send enrollment request"}</button>
    </form>
  );
}

export function LoginForm() {
  const [s, act, pending] = useActionState(loginAction, undefined);
  return (
    <form action={act} className="space-y-4">
      <L t="E-mail"><input name="email" type="email" autoComplete="username" required className="field" /></L>
      <L t="Password"><input name="password" type="password" autoComplete="current-password" required className="field" /></L>
      <Msg s={s} />
      <button disabled={pending} className="btn btn-blue btn-pop w-full">{pending ? "Signing in..." : "Sign in"}</button>
      <p className="text-center text-sm"><Link href="/forgot" className="font-bold underline decoration-pink decoration-2 underline-offset-4">Forgot my password</Link></p>
    </form>
  );
}

export function CommentForm({ lessonId }: { lessonId: number }) {
  const [s, act, pending] = useActionState(addComment.bind(null, lessonId), undefined);
  return (
    <form action={act} className="space-y-3">
      <label className="block text-sm font-bold" htmlFor="body">Leave a comment</label>
      <textarea id="body" name="body" rows={3} maxLength={300} required className="field" placeholder="What did you think of the lesson?" />
      <Msg s={s} />
      <button disabled={pending} className="btn btn-blue">{pending ? "Posting..." : "Post comment"}</button>
    </form>
  );
}

type LessonVals = { title?: string; description?: string; video_url?: string; course_id?: number; published?: number };
export function LessonForm({ id, courses, v }: { id: number | null; courses: { id: number; title: string }[]; v?: LessonVals }) {
  const [s, act, pending] = useActionState(saveLesson.bind(null, id), undefined);
  return (
    <form key={JSON.stringify(s?.values ?? null)} action={act} className="space-y-4 rounded-3xl border-2 border-ink bg-surface p-6 md:p-8">
      <L t="Lesson title"><input name="title" defaultValue={s?.values?.title ?? v?.title} required maxLength={120} className="field" /></L>
      <L t="Course">
        <select name="course" defaultValue={s?.values?.course ?? v?.course_id ?? ""} required className="field">
          <option value="" disabled>Choose the course</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </L>
      <L t="Video link (YouTube only in this demo)"><input name="video" type="url" defaultValue={s?.values?.video ?? v?.video_url} required placeholder="https://" className="field" /></L>
      <L t="Description"><textarea name="description" defaultValue={s?.values?.description ?? v?.description} rows={4} maxLength={400} className="field" /></L>
      <label className="flex min-h-11 items-center gap-3 font-bold"><input type="checkbox" name="published" defaultChecked={s?.values ? s.values.published === "1" : v?.published === 1} className="h-5 w-5 accent-[var(--blue)]" />Publish to students</label>
      <Msg s={s} />
      <button disabled={pending} className="btn btn-blue">{pending ? "Saving..." : id ? "Save changes" : "Create lesson"}</button>
    </form>
  );
}

export function UserForm() {
  const [s, act, pending] = useActionState(createUser, undefined);
  return (
    <form action={act} className="grid gap-3 sm:grid-cols-2">
      <L t="Name"><input name="name" required className="field" /></L>
      <L t="E-mail"><input name="email" type="email" required className="field" /></L>
      <L t="Initial password (10+ characters)"><input name="password" type="text" minLength={10} required className="field" /></L>
      <L t="Access type"><select name="role" defaultValue="student" className="field"><option value="student">Student</option><option value="teacher">Teacher</option><option value="admin">Admin</option></select></L>
      <div className="space-y-3 sm:col-span-2"><Msg s={s} /><button disabled={pending} className="btn btn-blue">Create user</button></div>
    </form>
  );
}

export function CourseForm() {
  const [s, act, pending] = useActionState(createCourse, undefined);
  return (
    <form action={act} className="grid gap-3 sm:grid-cols-2">
      <L t="Title"><input name="title" required className="field" /></L>
      <L t="Course hours"><input name="hours" type="number" defaultValue={40} min={4} max={400} className="field" /></L>
      <div className="sm:col-span-2"><L t="Short description"><input name="summary" required maxLength={240} className="field" /></L></div>
      <L t="Card color"><select name="tone" className="field"><option value="pink">Pink</option><option value="blue">Blue</option><option value="sand">Sand</option></select></L>
      <div className="flex items-end"><button disabled={pending} className="btn btn-blue">Create course</button></div>
      <div className="sm:col-span-2"><Msg s={s} /></div>
    </form>
  );
}

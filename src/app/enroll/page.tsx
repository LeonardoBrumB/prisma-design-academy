import { db } from "@/lib/db";
import { SiteHeader, SiteFooter } from "@/components/Shell";
import { EnrollForm } from "@/components/Forms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Enrollment request | Prisma" };

export default async function Enroll({ searchParams }: { searchParams: Promise<{ course?: string }> }) {
  const { course } = await searchParams;
  const courses = await db().prepare("SELECT id,title,slug FROM courses ORDER BY id").all() as { id: number; title: string; slug: string }[];
  return (
    <>
      <SiteHeader />
      <main className="mx-auto grid max-w-7xl gap-12 px-5 py-14 md:px-8 md:py-24 lg:grid-cols-2">
        <div>
          <h1 className="font-display text-5xl font-extrabold leading-none tracking-tight md:text-7xl">Start with an enrollment request.</h1>
          <p className="mt-6 max-w-md text-lg text-soft">No payment now. You choose the course, our team confirms your details and explains the next steps by e-mail.</p>
          <ul className="mt-8 space-y-3 text-lg font-semibold">
            <li className="flex gap-3"><span className="text-pink" aria-hidden="true">●</span>Reply within 2 business days</li>
            <li className="flex gap-3"><span className="text-blue" aria-hidden="true">●</span>Lessons on your own schedule</li>
            <li className="flex gap-3"><span className="text-pink" aria-hidden="true">●</span>Access to the student portal</li>
          </ul>
        </div>
        <EnrollForm courses={courses} current={course} />
      </main>
      <SiteFooter />
    </>
  );
}

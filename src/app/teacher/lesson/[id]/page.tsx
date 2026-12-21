import { requireRole } from "@/lib/auth";
import LessonEdit from "@/components/LessonEdit";

export const dynamic = "force-dynamic";

export default async function EditLesson({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("teacher");
  return <LessonEdit user={user} id={Number((await params).id)} back="/teacher" links={[["/teacher", "My lessons"]]} />;
}

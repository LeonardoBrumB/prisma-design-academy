import { requireRole } from "@/lib/auth";
import LessonEdit from "@/components/LessonEdit";

export const dynamic = "force-dynamic";

export default async function NewLesson() {
  const user = await requireRole("teacher");
  return <LessonEdit user={user} id={null} back="/teacher" links={[["/teacher", "My lessons"]]} />;
}

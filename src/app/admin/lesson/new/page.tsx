import { requireRole } from "@/lib/auth";
import LessonEdit from "@/components/LessonEdit";

export const dynamic = "force-dynamic";

export default async function NewLesson() {
  const user = await requireRole("admin");
  return <LessonEdit user={user} id={null} back="/admin?tab=lessons" links={[["/admin", "Dashboard"]]} />;
}

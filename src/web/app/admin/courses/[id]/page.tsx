import { AdminCourseEditorPageContent } from "@/components/admin/course-editor-content";

/**
 * Admin course editor route — a real dynamic segment so editor URLs are
 * shareable and bookmarkable (/admin/courses/<id>). The admin role is
 * re-checked server-side per request (architecture rule 1); AdminGate is
 * cosmetic only.
 *
 * Static export requires at least one param set, and course ids can't be
 * enumerated at build time (they need an admin session), so we emit a single
 * placeholder param; the editor renders its forbidden/error state for it.
 */
export function generateStaticParams(): { id: string }[] {
  return [{ id: "offline" }];
}

export default async function AdminCourseEditorRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AdminCourseEditorPageContent courseId={id} />;
}
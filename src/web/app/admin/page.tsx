"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AdminGate } from "@/components/admin/admin-gate";
import { CourseForm } from "@/components/admin/course-form";
import { AdminCourseEditorPageContent } from "@/components/admin/course-editor-content";
import { getMessages, useLocale } from "@/lib/i18n";
import {
  adminCreateCourse,
  adminDeleteCourse,
  adminListCourses,
  adminPublishCourse,
  type AdminCourse,
} from "@/lib/api";
import { formatPrice } from "@/lib/format";

/**
 * Admin course list + create form. Every mutation goes through the typed
 * client; the API re-checks the admin role per request (architecture rule 1).
 * When the URL carries ?course=<id> the lesson editor is swapped in
 * client-side (no [id] route is used).
 */
function AdminCourseList() {
  const locale = useLocale();
  const t = getMessages(locale).admin;
  const [courses, setCourses] = useState<AdminCourse[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(() => {
    adminListCourses()
      .then((list) => {
        setCourses(list);
        setError(null);
      })
      .catch(() => setError(t.errorGeneric));
  }, [t]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleCreate = async (values: {
    slug: string;
    title: string;
    summary: string;
    description: string;
    level: string;
    priceCents: number;
  }) => {
    try {
      await adminCreateCourse({
        slug: values.slug,
        title: values.title,
        summary: values.summary,
        description: values.description,
        level: values.level as AdminCourse["level"],
        price_cents: values.priceCents,
      });
      setNotice(t.created);
      refresh();
      return true;
    } catch {
      setError(t.errorGeneric);
      return false;
    }
  };

  const handlePublish = async (id: string) => {
    try {
      await adminPublishCourse(id);
      refresh();
    } catch {
      setError(t.errorGeneric);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t.deleteConfirm)) return;
    try {
      await adminDeleteCourse(id);
      setNotice(t.deleted);
      refresh();
    } catch {
      setError(t.errorGeneric);
    }
  };

  return (
    <>
      {error && (
        <p role="alert" className="mt-6 text-[13.5px] text-ink-soft">
          {error}
        </p>
      )}
      {notice && <p className="mt-6 text-[13.5px] text-ink-soft">{notice}</p>}

      {courses && (
        <section className="mt-8">
          <h2 className="font-serif text-xl">{t.coursesHeading}</h2>
          <ul className="mt-3 divide-y divide-line rounded-[10px] border-[1.5px] border-ink bg-card">
            {courses.map((course) => (
              <li
                key={course.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[14.5px] font-semibold">{course.title}</p>
                  <p className="font-mono text-[12.5px] text-ink-soft">
                    /{course.slug} · {formatPrice(course.price_cents, course.currency)} ·{" "}
                    {course.published ? t.published : t.draft}
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 text-[13.5px]">
                  <Link href={`/admin?course=${course.id}`} className="underline">
                    {t.open}
                  </Link>
                  {!course.published && (
                    <button
                      type="button"
                      className="underline"
                      onClick={() => handlePublish(course.id)}
                    >
                      {t.publish}
                    </button>
                  )}
                  <button
                    type="button"
                    className="underline"
                    onClick={() => handleDelete(course.id)}
                  >
                    {t.delete}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-serif text-xl">{t.createHeading}</h2>
        <div className="mt-3 max-w-[560px]">
          <CourseForm
            messages={t}
            showSlug
            submitLabel={t.create}
            busyLabel={t.saving}
            onSubmit={handleCreate}
          />
        </div>
      </section>
    </>
  );
}

function AdminHome() {
  const courseId = useSearchParams().get("course");
  if (courseId) {
    return <AdminCourseEditorPageContent courseId={courseId} />;
  }
  return (
    <AdminGate>
      <AdminCourseList />
    </AdminGate>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <AdminHome />
    </Suspense>
  );
}

"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

import Link from "next/link";
import { AdminGate } from "@/components/admin/admin-gate";
import { getMessages, useLocale } from "@/lib/i18n";
import {
  adminCreateLesson,
  adminDeleteLesson,
  adminIssueVideoUpload,
  adminListCourses,
  adminListLessons,
  adminListStudents,
  adminUpdateCourse,
  adminUpdateLesson,
  uploadVideoToStream,
  type AdminCourse,
  type AdminLesson,
  type AdminStudent,
} from "@/lib/api";
import { formatPrice } from "@/lib/format";

type LessonState =
  | { status: "loading" }
  | { status: "ready"; lessons: AdminLesson[] }
  | { status: "error" };

type StudentsState =
  | { status: "loading" }
  | { status: "ready"; students: AdminStudent[] }
  | { status: "error" };

/**
 * Admin course editor: copy/price form, lesson list with one-time video
 * upload tickets, and the derived buyer list (architecture rule 3 — students
 * are read from paid orders, never from a stored entitlement).
 */
function AdminCourseEditor({ courseId }: { courseId: string }) {
  const locale = useLocale();
  const t = getMessages(locale).admin;
  const [course, setCourse] = useState<AdminCourse | null>(null);
  const [courseNotFound, setCourseNotFound] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lessons, setLessons] = useState<LessonState>({ status: "loading" });
  const [students, setStudents] = useState<StudentsState>({ status: "loading" });
  const [uploading, setUploading] = useState<string | null>(null);

  const refreshCourse = useCallback(() => {
    if (!courseId) return;
    adminListCourses()
      .then((list) => {
        const found = list.find((c) => c.id === courseId);
        if (found) {
          setCourse(found);
          setCourseNotFound(false);
        } else {
          setCourseNotFound(true);
        }
      })
      .catch(() => setError(t.errorGeneric));
  }, [courseId, t]);

  const refreshLessons = useCallback(() => {
    if (!courseId) return;
    adminListLessons(courseId)
      .then((list) => setLessons({ status: "ready", lessons: list }))
      .catch(() => setLessons({ status: "error" }));
  }, [courseId]);

  const refreshStudents = useCallback(() => {
    if (!courseId) return;
    adminListStudents(courseId)
      .then((list) => setStudents({ status: "ready", students: list }))
      .catch(() => setStudents({ status: "error" }));
  }, [courseId]);

  useEffect(() => {
    refreshCourse();
    refreshLessons();
    refreshStudents();
  }, [refreshCourse, refreshLessons, refreshStudents]);

  const handleSaveCourse = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!course) return;
    const form = new FormData(event.currentTarget);
    try {
      await adminUpdateCourse(course.id, {
        title: String(form.get("title") ?? ""),
        summary: String(form.get("summary") ?? ""),
        description: String(form.get("description") ?? ""),
        level: String(form.get("level") ?? course.level) as AdminCourse["level"],
        price_cents: Number.parseInt(String(form.get("price_cents") ?? "0"), 10),
      });
      setNotice(t.saved);
      refreshCourse();
    } catch {
      setError(t.errorGeneric);
    }
  };

  const handleAddLesson = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!courseId) return;
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const position = Number.parseInt(String(form.get("position") ?? "0"), 10);
    if (!title) return;
    try {
      await adminCreateLesson(courseId, { title, position });
      setLessons({ status: "loading" });
      refreshLessons();
      event.currentTarget.reset();
    } catch {
      setError(t.errorGeneric);
    }
  };

  const handleUpload = async (lesson: AdminLesson) => {
    if (!courseId) return;
    setError(null);
    setUploading(lesson.id);
    try {
      // Pick the file first, then issue the one-time ticket and PUT the file
      // straight to Stream — the video bytes never traverse the API container
      // (design doc §7.1). Issuing before the picker would burn the ticket
      // if the user cancels.
      const file = await pickVideoFile();
      if (!file) {
        setUploading(null);
        return;
      }
      const ticket = await adminIssueVideoUpload(lesson.id);
      await uploadVideoToStream(ticket.upload_url, file);
      setNotice(t.uploaded);
      refreshLessons();
    } catch {
      setError(t.uploadError);
    } finally {
      setUploading(null);
    }
  };

  const handleLessonTitle = async (lesson: AdminLesson) => {
    const title = window.prompt(t.lessonTitle, lesson.title);
    if (title == null) return;
    try {
      await adminUpdateLesson(lesson.id, { title, position: lesson.position });
      refreshLessons();
    } catch {
      setError(t.errorGeneric);
    }
  };

  const handleDeleteLesson = async (lesson: AdminLesson) => {
    try {
      await adminDeleteLesson(lesson.id);
      refreshLessons();
    } catch {
      setError(t.errorGeneric);
    }
  };

  if (courseNotFound) {
    return (
      <p role="alert" className="mt-8 text-ink-soft">
        {t.notFound}
      </p>
    );
  }

  const fieldClass =
    "mt-1 w-full rounded-[8px] border-[1.5px] border-ink bg-card px-3 py-2 text-[14.5px]";

  return (
    <>
      {error && (
        <p role="alert" className="mt-6 text-[13.5px] text-ink-soft">
          {error}
        </p>
      )}
      {notice && <p className="mt-6 text-[13.5px] text-ink-soft">{notice}</p>}
      <p className="mt-2">
        <Link href="/admin" className="text-[13.5px] underline">
          {t.backToCourses}
        </Link>
      </p>

      {!course && (
        <p className="mt-8 text-ink-soft">{t.loading}</p>
      )}

      {course && (
        <>
          <section className="mt-8">
            <h2 className="font-serif text-xl">
              {course.title}{" "}
              <span className="font-mono text-[12.5px] text-ink-soft">
                /{course.slug} · {formatPrice(course.price_cents, course.currency)} ·{" "}
                {course.published ? t.published : t.draft}
              </span>
            </h2>
            <form onSubmit={handleSaveCourse} className="mt-3 grid max-w-[560px] gap-4">
              <label className="block text-[13.5px]">
                {t.titleLabel}
                <input
                  className={fieldClass}
                  name="title"
                  defaultValue={course.title}
                  required
                />
              </label>
              <label className="block text-[13.5px]">
                {t.summaryLabel}
                <input
                  className={fieldClass}
                  name="summary"
                  defaultValue={course.summary}
                />
              </label>
              <label className="block text-[13.5px]">
                {t.descriptionLabel}
                <textarea
                  className={`${fieldClass} min-h-[120px]`}
                  name="description"
                  defaultValue={course.description}
                />
              </label>
              <div className="flex flex-wrap gap-4">
                <label className="block text-[13.5px]">
                  {t.levelLabel}
                  <select className={fieldClass} name="level" defaultValue={course.level}>
                    <option value="beginner">beginner</option>
                    <option value="intermediate">intermediate</option>
                    <option value="advanced">advanced</option>
                  </select>
                </label>
                <label className="block text-[13.5px]">
                  {t.priceLabel}
                  <input
                    className={fieldClass}
                    name="price_cents"
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={course.price_cents}
                    required
                  />
                </label>
              </div>
              <div>
                <button type="submit" className="btn btn-primary">
                  {t.save}
                </button>
              </div>
            </form>
          </section>

          <section className="mt-10">
            <h2 className="font-serif text-xl">{t.lessonsHeading}</h2>
            {lessons.status === "loading" && (
              <p className="mt-3 text-ink-soft">{t.loading}</p>
            )}
            {lessons.status === "error" && (
              <p role="alert" className="mt-3 text-ink-soft">
                {t.errorGeneric}
              </p>
            )}
            {lessons.status === "ready" && (
              <>
                <ul className="mt-3 divide-y divide-line rounded-[10px] border-[1.5px] border-ink bg-card">
                  {lessons.lessons.map((lesson) => (
                    <li
                      key={lesson.id}
                      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3"
                    >
                      <span className="text-[14.5px]">
                        <span className="mr-3 font-mono text-[12.5px] text-ink-soft">
                          {String(lesson.position).padStart(2, "0")}
                        </span>
                        {lesson.title}
                        <span className="ml-3 font-mono text-[12.5px] text-ink-soft">
                          {lesson.stream_asset_id ? t.hasVideo : t.noVideo}
                        </span>
                      </span>
                      <span className="flex flex-wrap gap-3 text-[13.5px]">
                        <button
                          type="button"
                          className="underline"
                          onClick={() => handleLessonTitle(lesson)}
                        >
                          {t.edit}
                        </button>
                        <button
                          type="button"
                          className="underline disabled:opacity-50"
                          disabled={uploading === lesson.id}
                          onClick={() => handleUpload(lesson)}
                        >
                          {uploading === lesson.id ? t.uploading : t.uploadVideo}
                        </button>
                        <button
                          type="button"
                          className="underline"
                          onClick={() => handleDeleteLesson(lesson)}
                        >
                          {t.delete}
                        </button>
                      </span>
                    </li>
                  ))}
                </ul>
                <form
                  onSubmit={handleAddLesson}
                  className="mt-4 flex max-w-[560px] flex-wrap items-end gap-3"
                >
                  <label className="block flex-1 text-[13.5px]">
                    {t.lessonTitle}
                    <input className={fieldClass} name="title" required />
                  </label>
                  <label className="text-[13.5px]">
                    {t.position}
                    <input
                      className={fieldClass}
                      name="position"
                      type="number"
                      min="1"
                      defaultValue={(lessons.lessons.length + 1)}
                    />
                  </label>
                  <button type="submit" className="btn">
                    {t.addLesson}
                  </button>
                </form>
              </>
            )}
          </section>

          <section className="mt-10">
            <h2 className="font-serif text-xl">{t.studentsHeading}</h2>
            {students.status === "loading" && (
              <p className="mt-3 text-ink-soft">{t.loading}</p>
            )}
            {students.status === "error" && (
              <p role="alert" className="mt-3 text-ink-soft">
                {t.errorGeneric}
              </p>
            )}
            {students.status === "ready" &&
              (students.students.length === 0 ? (
                <p className="mt-3 text-ink-soft">{t.noStudents}</p>
              ) : (
                <ul className="mt-3 divide-y divide-line rounded-[10px] border-[1.5px] border-ink bg-card">
                  {students.students.map((student) => (
                    <li
                      key={student.user_id}
                      className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-3 text-[14.5px]"
                    >
                      <span>
                        {student.email}
                        {student.name ? ` — ${student.name}` : ""}
                      </span>
                      <span className="font-mono text-[12.5px] text-ink-soft">
                        {t.purchasedAt}: {student.purchased_at.slice(0, 10)}
                      </span>
                    </li>
                  ))}
                </ul>
              ))}
          </section>
        </>
      )}
    </>
  );
}

function AdminCourseEditorPageContent({ courseId }: { courseId: string }) {
  return (
    <AdminGate>
      <AdminCourseEditor courseId={courseId} />
    </AdminGate>
  );
}

/** Opens a native file picker and resolves with the chosen video file. */
function pickVideoFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "video/*";
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null), {
      once: true,
    });
    input.click();
  });
}

export { AdminCourseEditorPageContent };

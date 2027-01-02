/**
 * Typed client for the .NET backend (design doc §4). All business data goes
 * through here — the web app never touches the database directly.
 */

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/+$/, "") ?? "http://localhost:5000";

export type CourseLevel = "beginner" | "intermediate" | "advanced";

/** Shape of GET /api/v1/courses (design doc §4.1). */
export interface CourseSummary {
  id: string;
  slug: string;
  title: string;
  summary: string;
  level: CourseLevel;
  price_cents: number;
  currency: string;
}

/** Shared error envelope (design doc §4). */
export interface ApiErrorBody {
  error: { code: string; message: string };
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    // The session cookie is host-scoped but the storefront (:3000) calls the API
    // (:5000) cross-origin, so cookies are only sent with credentials included.
    credentials: "include",
    headers: { Accept: "application/json", ...init?.headers },
  });

  if (!response.ok) {
    let body: ApiErrorBody | undefined;
    try {
      body = (await response.json()) as ApiErrorBody;
    } catch {
      // Error envelope is optional; fall back to status text below.
    }
    throw new ApiError(
      response.status,
      body?.error?.code ?? "request_failed",
      body?.error?.message ?? response.statusText,
    );
  }

  // Some endpoints (e.g. magic-link) answer 200 with an empty body.
  const text = await response.text();
  return (text.length > 0 ? JSON.parse(text) : undefined) as T;
}

/** Current-user shape returned by GET /api/v1/me (design doc §4.2). */
export interface Me {
  id: string;
  email: string;
  name: string | null;
  role: string;
}

/** Current session user. Throws ApiError (401) when there is no valid session cookie. */
export function fetchMe(): Promise<Me> {
  return request<Me>("/api/v1/me");
}

/** Revokes the session server-side and clears the cookie (design doc §4.2). */
export async function signOut(): Promise<void> {
  await request<unknown>("/api/v1/auth/logout", { method: "POST" });
}

/** Published course catalog for the storefront (public endpoint). */
export function fetchPublishedCourses(): Promise<CourseSummary[]> {
  return request<CourseSummary[]>("/api/v1/courses", { cache: "no-store" });
}
/**
 * Requests a one-time magic-link sign-in email (design doc §4.1, §5.2).
 * The endpoint always answers 200 for valid input (no account enumeration),
 * so a resolved promise means the email is on its way; non-OK responses
 * (e.g. 429 rate limit) throw ApiError.
 */
export async function requestMagicLink(email: string): Promise<void> {
  await request<unknown>("/api/v1/auth/magic-link", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

/**
 * Courses the signed-in user owns via paid orders (design doc §4.2). 401 when
 * there is no valid session cookie — callers surface the sign-in prompt.
 */
export function fetchMyCourses(): Promise<CourseSummary[]> {
  return request<CourseSummary[]>("/api/v1/my-courses");
}

/**
 * Entry point of the Google OAuth flow (design doc §5.3). Full-page navigation:
 * the API redirects to Google and back, setting the session cookie on the API
 * domain. Not a fetch — the browser must follow the redirects.
 */
export const googleSignInStartUrl = `${API_BASE}/api/v1/auth/google/start`;

/** One curriculum line on the public course detail page (design doc §4.1). */
export interface LessonOutline {
  id: string;
  title: string;
  position: number;
  duration_seconds: number | null;
}

/** Shape of GET /api/v1/courses/{slug} (design doc §4.1). */
export interface CourseDetail {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  level: CourseLevel;
  price_cents: number;
  currency: string;
  lessons: LessonOutline[];
}

/** Public course detail including the curriculum outline (no asset ids). */
export function fetchCourseDetail(slug: string): Promise<CourseDetail> {
  return request<CourseDetail>(`/api/v1/courses/${encodeURIComponent(slug)}`, {
    cache: "no-store",
  });
}

/** Shape of POST /api/v1/billing/checkout-session response (design doc §4.1). */
export interface CheckoutSession {
  url: string;
}

/**
 * Starts a hosted Stripe Checkout session for a course (design doc §6.2).
 * Works for guests (sign-in after payment); 409 when the buyer already owns
 * the course. The returned URL is the Stripe-hosted page — never touch
 * card data locally.
 */
export function createCheckoutSession(courseSlug: string): Promise<CheckoutSession> {
  return request<CheckoutSession>("/api/v1/billing/checkout-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ course_slug: courseSlug }),
  });
}

/** Shape of GET /api/v1/billing/return (design doc §4.1). */
export interface CheckoutReturn {
  session_id: string;
  status: string;
  payment_status: string | null;
  customer_email: string | null;
}

/**
 * Order status for a Stripe checkout session, rendered by /checkout/success.
 * Reporting only — the webhook alone grants entitlement (architecture rule 2).
 */
export function fetchCheckoutReturn(sessionId: string): Promise<CheckoutReturn> {
  const query = new URLSearchParams({ session_id: sessionId });
  return request<CheckoutReturn>(`/api/v1/billing/return?${query.toString()}`, {
    cache: "no-store",
  });
}

// ---- Learning area (design doc §4.2, §7) ----

/** One lesson the signed-in user is entitled to (design doc §4.2). */
export interface OwnedLesson {
  id: string;
  title: string;
  position: number;
  duration_seconds: number | null;
  has_video: boolean;
}

/**
 * Lessons of a course the signed-in user owns. 401 without a session cookie;
 * the API is the only gate — hiding the UI is never the control (rule 1).
 */
export function fetchOwnedLessons(slug: string): Promise<OwnedLesson[]> {
  return request<OwnedLesson[]>(`/api/v1/my-courses/${encodeURIComponent(slug)}/lessons`);
}

/** Shape of GET /api/v1/lessons/{lessonId}/playback (design doc §4.2). */
export interface Playback {
  signed_url: string | null;
  embed_html: string | null;
}

/**
 * Short-TTL signed playback for a single lesson, fetched on demand when the
 * lesson is opened (rule 4 — never bulk, never stored, never raw asset URLs).
 */
export function fetchLessonPlayback(lessonId: string): Promise<Playback> {
  return request<Playback>(`/api/v1/lessons/${lessonId}/playback`);
}

// ---- Admin (design doc §4.3; every call 401/403s without an admin session) ----

/** Row of GET /api/v1/admin/courses — all courses, including drafts. */
export interface AdminCourse {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  level: CourseLevel;
  price_cents: number;
  currency: string;
  stripe_price_id: string | null;
  published: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

/** Body of POST /api/v1/admin/courses. */
export interface AdminCourseCreateInput {
  slug: string;
  title: string;
  summary: string;
  description: string;
  level: CourseLevel;
  price_cents: number;
}

/** Body of PUT /api/v1/admin/courses/{id} (the slug stays put). */
export interface AdminCourseUpdateInput {
  title: string;
  summary: string;
  description: string;
  level: CourseLevel;
  price_cents: number;
}

/** Row of GET /api/v1/admin/courses/{courseId}/lessons. */
export interface AdminLesson {
  id: string;
  title: string;
  position: number;
  stream_asset_id: string | null;
}

/** Body of the lesson create/update endpoints. */
export interface AdminLessonInput {
  title: string;
  position: number;
}

/** Row of GET /api/v1/admin/courses/{courseId}/students. */
export interface AdminStudent {
  user_id: string;
  email: string;
  name: string | null;
  purchased_at: string;
}

/** One-time Cloudflare Stream direct-upload ticket (design doc §7.1). */
export interface VideoUploadTicket {
  asset_id: string;
  upload_url: string;
  max_duration_seconds: number;
}

/** All courses, including unpublished drafts. */
export function adminListCourses(): Promise<AdminCourse[]> {
  return request<AdminCourse[]>("/api/v1/admin/courses");
}

/** Creates a draft course; returns its id (201). */
export function adminCreateCourse(input: AdminCourseCreateInput): Promise<{ id: string }> {
  return request<{ id: string }>("/api/v1/admin/courses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

/** Updates course copy and price. */
export async function adminUpdateCourse(id: string, input: AdminCourseUpdateInput): Promise<void> {
  await request<unknown>(`/api/v1/admin/courses/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

/** Deletes a course; 409 when paid orders exist (unpublish instead). */
export async function adminDeleteCourse(id: string): Promise<void> {
  await request<unknown>(`/api/v1/admin/courses/${id}`, { method: "DELETE" });
}

/** Publishes a course; first publish creates the Stripe product + price. */
export async function adminPublishCourse(id: string): Promise<void> {
  await request<unknown>(`/api/v1/admin/courses/${id}/publish`, { method: "POST" });
}

/** Lessons of a course in position order, with asset ids. */
export function adminListLessons(courseId: string): Promise<AdminLesson[]> {
  return request<AdminLesson[]>(`/api/v1/admin/courses/${courseId}/lessons`);
}

/** Adds a lesson; returns its id (201). */
export function adminCreateLesson(courseId: string, input: AdminLessonInput): Promise<{ id: string }> {
  return request<{ id: string }>(`/api/v1/admin/courses/${courseId}/lessons`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

/** Renames or repositions a lesson. */
export async function adminUpdateLesson(lessonId: string, input: AdminLessonInput): Promise<void> {
  await request<unknown>(`/api/v1/admin/lessons/${lessonId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

/** Deletes a lesson. */
export async function adminDeleteLesson(lessonId: string): Promise<void> {
  await request<unknown>(`/api/v1/admin/lessons/${lessonId}`, { method: "DELETE" });
}

/** Issues a one-time Stream direct-upload ticket and stores the asset id. */
export function adminIssueVideoUpload(lessonId: string): Promise<VideoUploadTicket> {
  return request<VideoUploadTicket>(`/api/v1/admin/lessons/${lessonId}/video`, {
    method: "POST",
  });
}

/**
 * PUTs the video body straight to the one-time Stream direct-upload URL
 * (design doc §7.1 — large files never traverse the API container).
 */
export async function uploadVideoToStream(uploadUrl: string, file: File): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type || "video/mp4" },
    body: file,
  });
  if (!response.ok) {
    throw new ApiError(response.status, "upload_failed", "Stream direct upload failed.");
  }
}

/** Buyers of a course, derived from paid orders (rule 3: entitlement is derived). */
export function adminListStudents(courseId: string): Promise<AdminStudent[]> {
  return request<AdminStudent[]>(`/api/v1/admin/courses/${courseId}/students`);
}

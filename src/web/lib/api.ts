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
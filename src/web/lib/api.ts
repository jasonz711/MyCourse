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

  return (await response.json()) as T;
}

/** Published course catalog for the storefront (public endpoint). */
export function fetchPublishedCourses(): Promise<CourseSummary[]> {
  return request<CourseSummary[]>("/api/v1/courses", { cache: "no-store" });
}
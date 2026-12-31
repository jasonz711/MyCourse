import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiError,
  fetchPublishedCourses,
  requestMagicLink,
} from "./api";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.unstubAllGlobals();
});

describe("fetchPublishedCourses", () => {
  it("returns the parsed catalog on success", async () => {
    const courses = [
      {
        id: "c1",
        slug: "ai-fundamentals",
        title: "AI Fundamentals",
        summary: "Start here.",
        level: "beginner",
        price_cents: 19900,
        currency: "AUD",
      },
    ];
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(courses), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ) as unknown as typeof fetch;

    await expect(fetchPublishedCourses()).resolves.toEqual(courses);
  });

  it("throws ApiError with the envelope code when the API errors", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code: "not_found", message: "Missing" } }),
        { status: 404, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    const error = await fetchPublishedCourses().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).code).toBe("not_found");
  });
});
describe("requestMagicLink", () => {
  it("posts the email as JSON to the magic-link endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, { status: 200 }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(requestMagicLink(" jason@company.com ")).resolves.toBeUndefined();

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toContain("/api/v1/auth/magic-link");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({
      email: " jason@company.com ",
    });
  });

  it("throws ApiError when the endpoint rate-limits (429)", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "rate_limited", message: "Slow down" },
        }),
        { status: 429, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    const error = await requestMagicLink("jason@company.com").catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(429);
    expect((error as ApiError).code).toBe("rate_limited");
  });
});
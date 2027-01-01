import { afterEach, describe, expect, it, vi } from "vitest";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.unstubAllGlobals();
  vi.resetModules();
});

/**
 * The session store is a module singleton, so each test gets a fresh module
 * graph via resetModules + dynamic import.
 */
async function freshSession() {
  vi.resetModules();
  return import("./session");
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const me = { id: "u1", email: "jason@company.com", name: null, role: "student" };

describe("session store", () => {
  it("starts in loading and settles to authenticated when /me succeeds", async () => {
    const { loadSession, getSessionState } = await freshSession();
    expect(getSessionState().status).toBe("loading");

    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse(me)) as unknown as typeof fetch;

    await loadSession();
    expect(getSessionState()).toEqual({ status: "authenticated", me });
  });

  it("settles to anonymous when /me 401s", async () => {
    const { loadSession, getSessionState } = await freshSession();
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({ error: { code: "unauthenticated", message: "Sign in" } }, 401),
    ) as unknown as typeof fetch;

    await loadSession();
    expect(getSessionState().status).toBe("anonymous");
  });

  it("settles to anonymous on network failure (API down)", async () => {
    const { loadSession, getSessionState } = await freshSession();
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError("Failed to fetch")) as unknown as typeof fetch;

    await loadSession();
    expect(getSessionState().status).toBe("anonymous");
  });

  it("loadSession is idempotent while a probe is in flight", async () => {
    const { loadSession } = await freshSession();
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(me)) as unknown as typeof fetch;
    globalThis.fetch = fetchMock;

    await Promise.all([loadSession(), loadSession()]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("signOutAndClear revokes the session server-side and clears state", async () => {
    const { loadSession, getSessionState, signOutAndClear } = await freshSession();
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("/auth/logout")) return new Response(null, { status: 204 });
      return jsonResponse(me);
    }) as unknown as typeof fetch;
    globalThis.fetch = fetchMock;

    await loadSession();
    expect(getSessionState().status).toBe("authenticated");

    await signOutAndClear();
    expect(getSessionState().status).toBe("anonymous");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/auth/logout"),
      expect.objectContaining({ method: "POST" }),
    );
  });
});
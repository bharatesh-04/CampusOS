import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { authState } = vi.hoisted(() => ({
  authState: { session: null as { tenantId: string } | null },
}));

vi.mock("./auth-store", () => ({
  useAuthStore: {
    getState: () => ({
      session: authState.session,
      setSession: (session: { tenantId: string } | null) => {
        authState.session = session;
      },
    }),
  },
}));

import { apiFetch } from "./api";

describe("apiFetch session handling", () => {
  const tenantId = "tenant-1";
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

  beforeEach(() => {
    authState.session = { tenantId };
    fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    authState.session = null;
    vi.unstubAllGlobals();
  });

  it("refreshes an expired session once and retries the original request", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }));

    await expect(apiFetch<{ items: unknown[] }>("/api/v1/students"))
      .resolves.toEqual({ items: [] });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/v1/auth/refresh");
    expect(fetchMock.mock.calls[1][1]).toMatchObject({
      method: "POST",
      credentials: "include",
      headers: { "X-Tenant-ID": tenantId },
    });
  });

  it("clears the stale session when refresh is rejected", async () => {
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));

    await expect(apiFetch("/api/v1/students"))
      .rejects.toMatchObject({
        message: "Your session expired. Please sign in again.",
        status: 401,
      });

    expect(authState.session).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not refresh an authorization denial and includes its status", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));

    await expect(apiFetch("/api/v1/students")).rejects.toMatchObject({
      message: "Request failed (HTTP 403)",
      status: 403,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not set JSON content type for multipart uploads", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      accepted: 0,
      rejected: 0,
      errors: [],
    }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }));

    await apiFetch("/api/v1/students/import", {
      method: "POST",
      body: new FormData(),
    });

    const headers = fetchMock.mock.calls[0][1]?.headers;
    expect(headers).toBeInstanceOf(Headers);
    expect((headers as Headers).has("Content-Type")).toBe(false);
  });
});

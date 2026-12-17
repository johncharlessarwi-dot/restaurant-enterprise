import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  consumeLoginAttempt: vi.fn(),
  clearLoginAttempts: vi.fn(),
  findFirst: vi.fn(),
  verifyPassword: vi.fn(),
  createSession: vi.fn()
}));

vi.mock("@/lib/login-throttle", () => ({
  consumeLoginAttempt: mocks.consumeLoginAttempt,
  clearLoginAttempts: mocks.clearLoginAttempts
}));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { findFirst: mocks.findFirst } } }));
vi.mock("@/lib/password", () => ({ verifyPassword: mocks.verifyPassword }));
vi.mock("@/lib/session", () => ({ createSession: mocks.createSession }));

import { POST } from "./route";

function request() {
  return new NextRequest("http://localhost/api/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost", "sec-fetch-site": "same-origin" },
    body: JSON.stringify({
      organizationSlug: "moshi",
      email: "owner@example.com",
      password: "not-a-real-password"
    })
  });
}

describe("POST /api/auth/login security throttle", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects login requests without a same-origin Origin header", async () => {
    const response = await POST(new NextRequest("http://localhost/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        organizationSlug: "moshi",
        email: "owner@example.com",
        password: "not-a-real-password"
      })
    }));

    expect(response.status).toBe(403);
    expect(mocks.consumeLoginAttempt).not.toHaveBeenCalled();
    expect(mocks.findFirst).not.toHaveBeenCalled();
  });

  it("rejects throttled login attempts before querying user records", async () => {
    mocks.consumeLoginAttempt.mockResolvedValue({ allowed: false, retryAfterSeconds: 420 });
    const response = await POST(request());

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("420");
    expect(mocks.findFirst).not.toHaveBeenCalled();
    expect(mocks.verifyPassword).not.toHaveBeenCalled();
    expect(mocks.createSession).not.toHaveBeenCalled();
  });

  it("fails closed when the persistent throttle cannot be checked", async () => {
    mocks.consumeLoginAttempt.mockRejectedValue(new Error("database unavailable"));
    const response = await POST(request());

    expect(response.status).toBe(503);
    expect(mocks.findFirst).not.toHaveBeenCalled();
    expect(mocks.verifyPassword).not.toHaveBeenCalled();
    expect(mocks.createSession).not.toHaveBeenCalled();
  });
});

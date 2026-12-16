import { afterEach, describe, expect, it, vi } from "vitest";

const { queryRaw } = vi.hoisted(() => ({ queryRaw: vi.fn() }));

vi.mock("@/lib/prisma", () => ({
  prisma: { $queryRaw: queryRaw }
}));

import { consumeLoginAttempt } from "./login-rate-limit";

describe("consumeLoginAttempt", () => {
  afterEach(() => {
    queryRaw.mockReset();
    vi.unstubAllEnvs();
  });

  it("stores the request against a keyed hash and permits attempts under the limit", async () => {
    vi.stubEnv("AUTH_SECRET", "test-secret-that-is-long-enough-for-hmac");
    queryRaw.mockResolvedValue([{ attempts: 3, windowStartedAt: new Date() }]);

    const result = await consumeLoginAttempt(new Headers({ "x-real-ip": "203.0.113.10" }));

    expect(result.allowed).toBe(true);
    expect(result.retryAfterSeconds).toBe(0);
    expect(queryRaw).toHaveBeenCalledOnce();
    expect(Array.from(queryRaw.mock.calls[0][0] as TemplateStringsArray).join(" ")).not.toContain("203.0.113.10");
  });

  it("blocks attempts after ten requests in the same fifteen-minute window", async () => {
    vi.stubEnv("AUTH_SECRET", "test-secret-that-is-long-enough-for-hmac");
    queryRaw.mockResolvedValue([{ attempts: 11, windowStartedAt: new Date() }]);

    const result = await consumeLoginAttempt(new Headers({ "x-forwarded-for": "203.0.113.11, 10.0.0.1" }));

    expect(result.allowed).toBe(false);
    expect(result.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("fails when the signing secret is missing", async () => {
    vi.stubEnv("AUTH_SECRET", "");

    await expect(consumeLoginAttempt(new Headers())).rejects.toThrow("AUTH_SECRET");
    expect(queryRaw).not.toHaveBeenCalled();
  });
});

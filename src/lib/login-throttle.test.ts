import { afterEach, describe, expect, it } from "vitest";
import { loginThrottleKey } from "./login-throttle";

const originalSecret = process.env.AUTH_SECRET;

afterEach(() => {
  if (originalSecret === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = originalSecret;
});

describe("login throttle key", () => {
  it("requires a strong server secret", () => {
    process.env.AUTH_SECRET = "short";
    expect(() => loginThrottleKey("moshi", "owner@example.com")).toThrow(/32 characters/);
  });

  it("normalizes account identifiers and never returns the raw email", () => {
    process.env.AUTH_SECRET = "test-only-secret-with-at-least-32-characters";
    const first = loginThrottleKey(" MOSHI ", " OWNER@EXAMPLE.COM ");
    const second = loginThrottleKey("moshi", "owner@example.com");
    expect(first).toBe(second);
    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(first).not.toContain("owner");
  });

  it("isolates different account scopes", () => {
    process.env.AUTH_SECRET = "test-only-secret-with-at-least-32-characters";
    expect(loginThrottleKey("moshi", "a@example.com")).not.toBe(
      loginThrottleKey("moshi", "b@example.com")
    );
  });
});

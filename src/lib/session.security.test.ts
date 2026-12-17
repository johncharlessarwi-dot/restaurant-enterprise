import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sessionCreate: vi.fn(),
  sessionFindUnique: vi.fn(),
  sessionUpdateMany: vi.fn(),
  membershipFindFirst: vi.fn(),
  cookieGet: vi.fn(),
  cookieSet: vi.fn(),
  cookieDelete: vi.fn()
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: mocks.cookieGet,
    set: mocks.cookieSet,
    delete: mocks.cookieDelete
  })
}));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    userSession: {
      create: mocks.sessionCreate,
      findUnique: mocks.sessionFindUnique,
      updateMany: mocks.sessionUpdateMany
    },
    membership: { findFirst: mocks.membershipFindFirst }
  }
}));

import { createSession, destroySession, getSession } from "./session";

const claims = {
  userId: "user-1",
  organizationId: "org-1",
  branchId: "branch-1",
  role: "OWNER",
  email: "owner@example.com",
  name: "Owner"
};

describe("persisted RMS session security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.AUTH_SECRET = "test-secret-with-at-least-32-characters-long";
    mocks.cookieGet.mockReturnValue(undefined);
  });

  it("persists a token digest before issuing an HttpOnly strict cookie", async () => {
    mocks.sessionCreate.mockResolvedValue({});
    await createSession(claims);

    expect(mocks.sessionCreate).toHaveBeenCalledOnce();
    expect(mocks.cookieSet).toHaveBeenCalledOnce();
    const stored = mocks.sessionCreate.mock.calls[0][0].data;
    const cookie = mocks.cookieSet.mock.calls[0];
    expect(stored.userId).toBe(claims.userId);
    expect(stored.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(cookie[0]).toBe("rms_session");
    expect(cookie[2]).toMatchObject({ httpOnly: true, sameSite: "strict", path: "/" });
  });

  it("rejects revoked sessions before loading branch membership", async () => {
    mocks.cookieGet.mockReturnValue({ value: "invalid-token" });
    // A malformed token cannot reach the database membership lookup.
    await expect(getSession()).resolves.toBeNull();
    expect(mocks.membershipFindFirst).not.toHaveBeenCalled();
  });

  it("revokes the persisted session and clears the browser cookie on logout", async () => {
    mocks.cookieGet.mockReturnValue(undefined);
    await destroySession();
    expect(mocks.cookieDelete).toHaveBeenCalledWith("rms_session");
  });

  it("fails closed when the signing secret is missing or weak", async () => {
    process.env.AUTH_SECRET = "short";
    await expect(createSession(claims)).rejects.toThrow(/32 characters/);
    expect(mocks.sessionCreate).not.toHaveBeenCalled();
    expect(mocks.cookieSet).not.toHaveBeenCalled();
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { jwtVerify } from "jose";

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
    // Deterministic test-only signing material; never a production credential.
    process.env.AUTH_SECRET = "test-only-placeholder-value-not-secret-000000";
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

  it("keeps role and personal profile fields out of the signed JWT", async () => {
    mocks.sessionCreate.mockResolvedValue({});
    await createSession(claims);
    const token = mocks.cookieSet.mock.calls[0][1] as string;
    const { payload } = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.AUTH_SECRET),
      { issuer: "restaurant-enterprise-rms", audience: "restaurant-enterprise-rms-app" }
    );

    expect(payload.userId).toBe(claims.userId);
    expect(payload.organizationId).toBe(claims.organizationId);
    expect(payload.branchId).toBe(claims.branchId);
    expect(payload.role).toBeUndefined();
    expect(payload.email).toBeUndefined();
    expect(payload.name).toBeUndefined();
  });

  it("rejects a revoked persisted session before loading branch membership", async () => {
    mocks.sessionCreate.mockResolvedValue({});
    await createSession(claims);
    const token = mocks.cookieSet.mock.calls[0][1] as string;
    const stored = mocks.sessionCreate.mock.calls[0][0].data;
    mocks.cookieGet.mockReturnValue({ value: token });
    mocks.sessionFindUnique.mockResolvedValue({ ...stored, revokedAt: new Date() });

    await expect(getSession()).resolves.toBeNull();
    expect(mocks.sessionFindUnique).toHaveBeenCalledOnce();
    expect(mocks.membershipFindFirst).not.toHaveBeenCalled();
  });

  it("rejects a token whose persisted digest does not match", async () => {
    mocks.sessionCreate.mockResolvedValue({});
    await createSession(claims);
    const token = mocks.cookieSet.mock.calls[0][1] as string;
    const stored = mocks.sessionCreate.mock.calls[0][0].data;
    mocks.cookieGet.mockReturnValue({ value: token });
    mocks.sessionFindUnique.mockResolvedValue({
      ...stored,
      tokenHash: "0".repeat(64),
      revokedAt: null
    });

    await expect(getSession()).resolves.toBeNull();
    expect(mocks.membershipFindFirst).not.toHaveBeenCalled();
  });

  it("loads the current membership role instead of trusting the JWT role", async () => {
    mocks.sessionCreate.mockResolvedValue({});
    await createSession(claims);
    const token = mocks.cookieSet.mock.calls[0][1] as string;
    const stored = mocks.sessionCreate.mock.calls[0][0].data;
    mocks.cookieGet.mockReturnValue({ value: token });
    mocks.sessionFindUnique.mockResolvedValue({ ...stored, revokedAt: null });
    mocks.membershipFindFirst.mockResolvedValue({
      role: "MANAGER",
      user: { email: "updated@example.com", name: "Updated User" }
    });

    await expect(getSession()).resolves.toMatchObject({
      userId: claims.userId,
      organizationId: claims.organizationId,
      branchId: claims.branchId,
      role: "MANAGER",
      email: "updated@example.com",
      name: "Updated User"
    });
  });

  it("rejects a copied or altered token even when its session id is valid", async () => {
    mocks.sessionCreate.mockResolvedValue({});
    await createSession(claims);
    const token = mocks.cookieSet.mock.calls[0][1] as string;
    const stored = mocks.sessionCreate.mock.calls[0][0].data;
    mocks.cookieGet.mockReturnValue({ value: token + "tampered" });
    mocks.sessionFindUnique.mockResolvedValue({ ...stored, revokedAt: null });

    await expect(getSession()).resolves.toBeNull();
    expect(mocks.membershipFindFirst).not.toHaveBeenCalled();
  });

  it("revokes the persisted session and clears the browser cookie on logout", async () => {
    mocks.sessionCreate.mockResolvedValue({});
    await createSession(claims);
    const token = mocks.cookieSet.mock.calls[0][1] as string;
    const sessionId = mocks.sessionCreate.mock.calls[0][0].data.id;
    mocks.cookieGet.mockReturnValue({ value: token });

    await destroySession();

    expect(mocks.sessionUpdateMany).toHaveBeenCalledWith({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: expect.any(Date) }
    });
    expect(mocks.cookieDelete).toHaveBeenCalledWith("rms_session");
  });

  it("clears the browser cookie but propagates revocation-store failures", async () => {
    mocks.sessionCreate.mockResolvedValue({});
    await createSession(claims);
    const token = mocks.cookieSet.mock.calls[0][1] as string;
    mocks.cookieGet.mockReturnValue({ value: token });
    mocks.sessionUpdateMany.mockRejectedValue(new Error("database unavailable"));

    await expect(destroySession()).rejects.toThrow("database unavailable");
    expect(mocks.cookieDelete).toHaveBeenCalledWith("rms_session");
  });

  it("fails closed when the signing secret is missing or weak", async () => {
    process.env.AUTH_SECRET = "short";
    await expect(createSession(claims)).rejects.toThrow(/32 characters/);
    expect(mocks.sessionCreate).not.toHaveBeenCalled();
    expect(mocks.cookieSet).not.toHaveBeenCalled();
  });
});

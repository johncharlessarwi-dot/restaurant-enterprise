import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  hasPermission: vi.fn(),
  isSameOriginMutation: vi.fn(),
  branchFindFirst: vi.fn(),
  userFindUnique: vi.fn(),
  membershipFindUnique: vi.fn(),
  membershipCreate: vi.fn(),
  auditLogCreate: vi.fn(),
  userCreate: vi.fn(),
  transaction: vi.fn()
}));

vi.mock("@/lib/session", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/access-control", () => ({ hasPermission: mocks.hasPermission }));
vi.mock("@/lib/csrf", () => ({ isSameOriginMutation: mocks.isSameOriginMutation }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: mocks.transaction,
    auditLog: { create: mocks.auditLogCreate },
    branch: { findFirst: mocks.branchFindFirst },
    user: { findUnique: mocks.userFindUnique },
    membership: { findUnique: mocks.membershipFindUnique, create: mocks.membershipCreate }
  }
}));
vi.mock("@/lib/password", () => ({ hashPassword: vi.fn() }));

import { POST } from "./route";

function makeRequest() {
  return new NextRequest("https://rms.example.test/api/team", {
    method: "POST",
    headers: {
      origin: "https://rms.example.test",
      "sec-fetch-site": "same-origin",
      "content-type": "application/json"
    },
    body: JSON.stringify({
      name: "New Administrator",
      email: "admin2@example.com",
      password: "Strong-password-123!",
      role: "ADMIN"
    })
  });
}

describe("team administrator assignment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({
      userId: "manager-1",
      organizationId: "org-1",
      branchId: "branch-1",
      role: "ADMIN"
    });
    mocks.hasPermission.mockReturnValue(true);
    mocks.isSameOriginMutation.mockReturnValue(true);
    mocks.transaction.mockImplementation(async (callback: (tx: {
      membership: { create: typeof mocks.membershipCreate };
      auditLog: { create: typeof mocks.auditLogCreate };
      user: { create: typeof mocks.userCreate };
    }) => unknown) => callback({
      membership: { create: mocks.membershipCreate },
      auditLog: { create: mocks.auditLogCreate },
      user: { create: mocks.userCreate }
    }));
  });

  it("does not let an existing administrator create another administrator", async () => {
    const response = await POST(makeRequest());

    expect(response.status).toBe(403);
    expect(mocks.branchFindFirst).not.toHaveBeenCalled();
    expect(mocks.userFindUnique).not.toHaveBeenCalled();
  });

  it("allows an organization owner to proceed with administrator assignment", async () => {
    mocks.getSession.mockResolvedValue({
      userId: "owner-1",
      organizationId: "org-1",
      branchId: "branch-1",
      role: "OWNER"
    });
    mocks.branchFindFirst.mockResolvedValue({ id: "branch-1" });
    mocks.userFindUnique.mockResolvedValue({ id: "existing-admin" });
    mocks.membershipFindUnique.mockResolvedValue(null);
    mocks.membershipCreate.mockResolvedValue({ id: "membership-1" });

    const response = await POST(makeRequest());

    expect(response.status).toBe(201);
    expect(mocks.branchFindFirst).toHaveBeenCalledOnce();
    expect(mocks.membershipCreate).toHaveBeenCalledOnce();
    expect(mocks.auditLogCreate).toHaveBeenCalledOnce();
  });
});

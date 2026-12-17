import { createHash, randomUUID } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export type SessionClaims = {
  userId: string;
  organizationId: string;
  branchId: string;
  role: string;
  email: string;
  name: string;
};

const COOKIE_NAME = "rms_session";
const SESSION_SECONDS = 60 * 60 * 8;
const ISSUER = "restaurant-enterprise-rms";
const AUDIENCE = "restaurant-enterprise-rms-app";

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be configured with at least 32 characters.");
  }
  return new TextEncoder().encode(secret);
}

function tokenDigest(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(claims: SessionClaims): Promise<void> {
  const sessionId = randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000);
  const token = await new SignJWT({ userId: claims.userId, organizationId: claims.organizationId, branchId: claims.branchId })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setJti(sessionId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .sign(secretKey());

  // Persist the token digest before issuing the cookie. A DB failure fails closed.
  await prisma.userSession.create({
    data: { id: sessionId, userId: claims.userId, tokenHash: tokenDigest(token), expiresAt }
  });

  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: SESSION_SECONDS
  });
}

export async function getSession(): Promise<SessionClaims | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      issuer: ISSUER,
      audience: AUDIENCE,
      algorithms: ["HS256"]
    });
    if (
      typeof payload.userId !== "string" ||
      typeof payload.organizationId !== "string" ||
      typeof payload.branchId !== "string" ||
      typeof payload.jti !== "string"
    ) return null;

    const persisted = await prisma.userSession.findUnique({
      where: { id: payload.jti },
      select: { userId: true, tokenHash: true, expiresAt: true, revokedAt: true }
    });
    if (
      !persisted ||
      persisted.userId !== payload.userId ||
      persisted.tokenHash !== tokenDigest(token) ||
      persisted.revokedAt !== null ||
      persisted.expiresAt.getTime() <= Date.now()
    ) return null;

    const membership = await prisma.membership.findFirst({
      where: {
        userId: payload.userId,
        branchId: payload.branchId,
        user: { organizationId: payload.organizationId, isActive: true, organization: { isActive: true } },
        branch: { isActive: true, organizationId: payload.organizationId }
      },
      select: { role: true, user: { select: { email: true, name: true } } }
    });
    if (!membership) return null;

    return {
      userId: payload.userId,
      organizationId: payload.organizationId,
      branchId: payload.branchId,
      role: membership.role,
      email: membership.user.email,
      name: membership.user.name
    };
  } catch {
    return null;
  }
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  let sessionId: string | null = null;

  if (token) {
    try {
      const { payload } = await jwtVerify(token, secretKey(), {
        issuer: ISSUER,
        audience: AUDIENCE,
        algorithms: ["HS256"]
      });
      if (typeof payload.jti === "string") sessionId = payload.jti;
    } catch {
      // Invalid or expired cookies are cleared without a database lookup.
    }
  }

  try {
    if (sessionId) {
      await prisma.userSession.updateMany({
        where: { id: sessionId, revokedAt: null },
        data: { revokedAt: new Date() }
      });
    }
  } finally {
    // Clear the browser copy even when the revocation store is unavailable.
    jar.delete(COOKIE_NAME);
  }
}

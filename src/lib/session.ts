import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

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

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be configured with at least 32 characters.");
  return new TextEncoder().encode(secret);
}

export async function createSession(claims: SessionClaims): Promise<void> {
  const token = await new SignJWT(claims)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .setIssuer("restaurant-enterprise-rms")
    .setAudience("restaurant-enterprise-rms-app")
    .sign(secretKey());

  const jar = await cookies();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS
  });
}

export async function getSession(): Promise<SessionClaims | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      issuer: "restaurant-enterprise-rms",
      audience: "restaurant-enterprise-rms-app",
      algorithms: ["HS256"]
    });
    if (
      typeof payload.userId !== "string" ||
      typeof payload.organizationId !== "string" ||
      typeof payload.branchId !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string"
    ) return null;
    return payload as unknown as SessionClaims;
  } catch {
    return null;
  }
}

export async function destroySession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}

import { createHmac } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const WINDOW_SECONDS = 15 * 60;
const MAX_ATTEMPTS = 8;

function throttleSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET must be configured before login throttling.");
  }
  if (secret.length < 32) {
    throw new Error("AUTH_SECRET must be at least 32 characters for login throttling.");
  }
  return secret;
}

/** Hash the account scope so raw emails are never stored in the throttle table. */
export function loginThrottleKey(organizationSlug: string, email: string): string {
  return createHmac("sha256", throttleSecret())
    .update(`${organizationSlug.trim().toLowerCase()}:${email.trim().toLowerCase()}`)
    .digest("hex");
}

export async function consumeLoginAttempt(
  organizationSlug: string,
  email: string
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const key = loginThrottleKey(organizationSlug, email);
  const rows = await prisma.$queryRaw<Array<{ attempts: number; windowStartedAt: Date }>>(Prisma.sql`
    INSERT INTO "LoginThrottle" ("key", "windowStartedAt", "attempts", "updatedAt")
    VALUES (${key}, NOW(), 1, NOW())
    ON CONFLICT ("key") DO UPDATE SET
      "attempts" = CASE
        WHEN "LoginThrottle"."windowStartedAt" <= NOW() - INTERVAL '15 minutes' THEN 1
        ELSE "LoginThrottle"."attempts" + 1
      END,
      "windowStartedAt" = CASE
        WHEN "LoginThrottle"."windowStartedAt" <= NOW() - INTERVAL '15 minutes' THEN NOW()
        ELSE "LoginThrottle"."windowStartedAt"
      END,
      "updatedAt" = NOW()
    RETURNING "attempts", "windowStartedAt"
  `);

  const row = rows[0];
  if (!row) throw new Error("Login throttle did not return a result.");
  const elapsed = Math.max(0, Math.floor((Date.now() - new Date(row.windowStartedAt).getTime()) / 1000));
  const retryAfterSeconds = Math.max(1, WINDOW_SECONDS - elapsed);
  return { allowed: row.attempts <= MAX_ATTEMPTS, retryAfterSeconds };
}

export async function clearLoginAttempts(organizationSlug: string, email: string): Promise<void> {
  await prisma.$executeRaw(Prisma.sql`DELETE FROM "LoginThrottle" WHERE "key" = ${loginThrottleKey(organizationSlug, email)}`);
}

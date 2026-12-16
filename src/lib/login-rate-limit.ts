import { createHmac } from "node:crypto";
import { prisma } from "@/lib/prisma";

const WINDOW_MINUTES = 15;
const MAX_ATTEMPTS = 10;

function getClientIp(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  // Vercel and common reverse proxies append the originating address first.
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "unknown";
}

function getRateLimitKey(headers: Headers): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be configured before login rate limiting.");
  }

  return createHmac("sha256", secret)
    .update(`restaurant-rms:login:${getClientIp(headers)}`)
    .digest("hex");
}

export async function consumeLoginAttempt(headers: Headers): Promise<{
  allowed: boolean;
  retryAfterSeconds: number;
}> {
  const key = getRateLimitKey(headers);
  const rows = await prisma.$queryRaw<Array<{ attempts: number; windowStartedAt: Date }>>`
    WITH cleanup AS (
      DELETE FROM "AuthRateLimit"
      WHERE "windowStartedAt" < NOW() - INTERVAL '24 hours'
      RETURNING 1
    )
    INSERT INTO "AuthRateLimit" ("key", "attempts", "windowStartedAt", "updatedAt")
    VALUES (${key}, 1, NOW(), NOW())
    ON CONFLICT ("key") DO UPDATE SET
      "attempts" = CASE
        WHEN "AuthRateLimit"."windowStartedAt" <= NOW() - INTERVAL '15 minutes' THEN 1
        ELSE "AuthRateLimit"."attempts" + 1
      END,
      "windowStartedAt" = CASE
        WHEN "AuthRateLimit"."windowStartedAt" <= NOW() - INTERVAL '15 minutes' THEN NOW()
        ELSE "AuthRateLimit"."windowStartedAt"
      END,
      "updatedAt" = NOW()
    RETURNING "attempts", "windowStartedAt"
  `;

  const row = rows[0];
  if (!row) throw new Error("Login rate limit state could not be persisted.");

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((row.windowStartedAt.getTime() + WINDOW_MINUTES * 60_000 - Date.now()) / 1000)
  );

  return {
    allowed: row.attempts <= MAX_ATTEMPTS,
    retryAfterSeconds: row.attempts <= MAX_ATTEMPTS ? 0 : retryAfterSeconds
  };
}

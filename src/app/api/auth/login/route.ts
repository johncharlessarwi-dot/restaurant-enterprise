import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { consumeLoginAttempt } from "@/lib/login-rate-limit";

export const runtime = "nodejs";

const loginSchema = z.object({
  organizationSlug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/),
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
  branchId: z.string().min(1).max(128).optional()
}).strict();

export async function POST(request: NextRequest) {
  let input: z.infer<typeof loginSchema>;
  try {
    input = loginSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid login details." }, { status: 400 });
  }

  try {
    const limit = await consumeLoginAttempt(request.headers);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(limit.retryAfterSeconds) }
        }
      );
    }
  } catch {
    // Fail closed: authentication must not silently lose its abuse protection.
    return NextResponse.json({ error: "Authentication is temporarily unavailable." }, { status: 503 });
  }

  const user = await prisma.user.findFirst({
    where: {
      email: input.email.toLowerCase(),
      isActive: true,
      organization: { slug: input.organizationSlug, isActive: true }
    },
    include: {
      organization: true,
      memberships: { where: { branch: { isActive: true } }, include: { branch: true } }
    }
  });

  if (!user || !(await verifyPassword(input.password, user.passwordHash))) {
    return NextResponse.json({ error: "Invalid organization, email, or password." }, { status: 401 });
  }

  const membership = input.branchId
    ? user.memberships.find((item) => item.branchId === input.branchId)
    : user.memberships.length === 1 ? user.memberships[0] : undefined;

  if (!membership) {
    return NextResponse.json({
      error: user.memberships.length > 1 ? "Choose a branch assigned to your account." : "Your account has no active branch access."
    }, { status: 403 });
  }

  await createSession({
    userId: user.id,
    organizationId: user.organizationId,
    branchId: membership.branchId,
    role: membership.role,
    email: user.email,
    name: user.name
  });

  return NextResponse.json({
    user: { name: user.name, email: user.email, role: membership.role },
    branch: { id: membership.branch.id, name: membership.branch.name },
    organization: { name: user.organization.name }
  });
}

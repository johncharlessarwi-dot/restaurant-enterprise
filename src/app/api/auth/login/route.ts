import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { createSession } from "@/lib/session";
import { consumeLoginAttempt, clearLoginAttempts } from "@/lib/login-throttle";
import { isSameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";

const loginSchema = z.object({
  organizationSlug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/),
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
  branchId: z.string().min(1).max(128).optional()
}).strict();

export async function POST(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  let input: z.infer<typeof loginSchema>;
  try {
    input = loginSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid login details." }, { status: 400 });
  }

  let throttle: { allowed: boolean; retryAfterSeconds: number };
  try {
    throttle = await consumeLoginAttempt(input.organizationSlug, input.email);
  } catch {
    return NextResponse.json({ error: "Login is temporarily unavailable. Please retry shortly." }, { status: 503 });
  }
  if (!throttle.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(throttle.retryAfterSeconds) } }
    );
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

  await clearLoginAttempts(input.organizationSlug, input.email);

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

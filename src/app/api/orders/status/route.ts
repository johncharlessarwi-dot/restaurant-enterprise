import { NextRequest, NextResponse } from "next/server";
import { OrderStatus } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { canTransitionOrder } from "@/lib/order-workflow";

export const runtime = "nodejs";

const updateStatusSchema = z.object({
  orderId: z.string().min(1).max(128),
  expectedStatus: z.nativeEnum(OrderStatus),
  status: z.nativeEnum(OrderStatus)
}).strict();

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "orders:update")) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  let input: z.infer<typeof updateStatusSchema>;
  try {
    input = updateStatusSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid status update payload." }, { status: 400 });
  }

  if (!canTransitionOrder(session.role as Role, input.expectedStatus, input.status)) {
    return NextResponse.json({ error: "This role cannot perform that order transition." }, { status: 403 });
  }

  const changed = await prisma.order.updateMany({
    where: { id: input.orderId, branchId: session.branchId, status: input.expectedStatus },
    data: { status: input.status }
  });

  if (changed.count !== 1) {
    return NextResponse.json({ error: "Order not found or its status has changed. Refresh and retry." }, { status: 409 });
  }

  const order = await prisma.order.findFirst({
    where: { id: input.orderId, branchId: session.branchId },
    include: { lines: true }
  });
  return NextResponse.json({ order });
}

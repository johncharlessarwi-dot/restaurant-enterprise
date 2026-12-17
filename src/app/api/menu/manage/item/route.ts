import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { hasPermission, type Role } from "@/lib/access-control";
import { isSameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";
const schema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  category: z.string().trim().min(2).max(80),
  price: z.number().positive().max(100000000),
  isAvailable: z.boolean()
}).strict();

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "menu:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Menu item ID is required." }, { status: 400 });
  const item = await prisma.menuItem.findFirst({ where: { id, branchId: session.branchId } });
  if (!item) return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
  return NextResponse.json({ item });
}

export async function PATCH(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "menu:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  let input: z.infer<typeof schema>;
  try { input = schema.parse(await request.json()); } catch { return NextResponse.json({ error: "Invalid menu item update." }, { status: 400 }); }
  const item = await prisma.$transaction(async tx => {
    const changed = await tx.menuItem.updateMany({
      where: { id: input.id, branchId: session.branchId },
      data: { name: input.name, description: input.description, category: input.category, price: input.price, isAvailable: input.isAvailable }
    });
    if (!changed.count) return null;
    const updated = await tx.menuItem.findFirst({ where: { id: input.id, branchId: session.branchId } });
    await tx.auditLog.create({ data: {
      organizationId: session.organizationId, branchId: session.branchId, actorUserId: session.userId,
      action: "MENU_ITEM_UPDATED", entityType: "MenuItem", entityId: input.id,
      metadata: { category: input.category, price: input.price, isAvailable: input.isAvailable }
    }});
    return updated;
  });
  if (!item) return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
  return NextResponse.json({ item });
}

export async function DELETE(request: NextRequest) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "Cross-origin request denied." }, { status: 403 });
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(session.role as Role, "menu:manage")) return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Menu item ID is required." }, { status: 400 });
  const archived = await prisma.$transaction(async tx => {
    const changed = await tx.menuItem.updateMany({ where: { id, branchId: session.branchId }, data: { isAvailable: false } });
    if (!changed.count) return false;
    await tx.auditLog.create({ data: {
      organizationId: session.organizationId, branchId: session.branchId, actorUserId: session.userId,
      action: "MENU_ITEM_ARCHIVED", entityType: "MenuItem", entityId: id
    }});
    return true;
  });
  if (!archived) return NextResponse.json({ error: "Menu item not found." }, { status: 404 });
  return NextResponse.json({ success: true });
}
